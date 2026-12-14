//go:build windows

package main

import (
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

var (
	kernel32 = syscall.NewLazyDLL("kernel32.dll")
	user32   = syscall.NewLazyDLL("user32.dll")
	shell32  = syscall.NewLazyDLL("shell32.dll")
	crypt32  = syscall.NewLazyDLL("crypt32.dll")

	pAllocConsole   = kernel32.NewProc("AllocConsole")
	pSetTitle       = kernel32.NewProc("SetConsoleTitleW")
	pSetOutCP       = kernel32.NewProc("SetConsoleOutputCP")
	pLocalFree      = kernel32.NewProc("LocalFree")
	pGetTick        = kernel32.NewProc("GetTickCount")
	pOpenProcess    = kernel32.NewProc("OpenProcess")
	pQueryImageName = kernel32.NewProc("QueryFullProcessImageNameW")
	pCloseHandle    = kernel32.NewProc("CloseHandle")
	pCreateMutex    = kernel32.NewProc("CreateMutexW")
	pGetModule      = kernel32.NewProc("GetModuleHandleW")

	pGetForeground  = user32.NewProc("GetForegroundWindow")
	pGetWindowText  = user32.NewProc("GetWindowTextW")
	pGetWindowPid   = user32.NewProc("GetWindowThreadProcessId")
	pGetLastInput   = user32.NewProc("GetLastInputInfo")
	pRegisterClass  = user32.NewProc("RegisterClassExW")
	pCreateWindow   = user32.NewProc("CreateWindowExW")
	pDefWindowProc  = user32.NewProc("DefWindowProcW")
	pGetMessage     = user32.NewProc("GetMessageW")
	pTranslateMsg   = user32.NewProc("TranslateMessage")
	pDispatchMsg    = user32.NewProc("DispatchMessageW")
	pLoadIcon       = user32.NewProc("LoadIconW")
	pMessageBox     = user32.NewProc("MessageBoxW")
	pRegisterWinMsg = user32.NewProc("RegisterWindowMessageW")

	pNotifyIcon = shell32.NewProc("Shell_NotifyIconW")
	pProtect    = crypt32.NewProc("CryptProtectData")
	pUnprotect  = crypt32.NewProc("CryptUnprotectData")
)

func u16(s string) *uint16 { p, _ := syscall.UTF16PtrFromString(s); return p }

// The program has no window of its own; when a person opens it, give it a console.
func openConsole(title string) {
	pAllocConsole.Call()
	pSetOutCP.Call(65001)
	pSetTitle.Call(uintptr(unsafe.Pointer(u16(title))))
	if f, err := os.OpenFile("CONIN$", os.O_RDWR, 0); err == nil {
		os.Stdin = f
	}
	if f, err := os.OpenFile("CONOUT$", os.O_RDWR, 0); err == nil {
		os.Stdout, os.Stderr = f, f
	}
}

// ---------- what is in front, and idle time ----------
func foreground() (app, title string) {
	h, _, _ := pGetForeground.Call()
	if h == 0 {
		return "(locked)", ""
	}
	buf := make([]uint16, 512)
	n, _, _ := pGetWindowText.Call(h, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	title = syscall.UTF16ToString(buf[:n])
	var pid uint32
	pGetWindowPid.Call(h, uintptr(unsafe.Pointer(&pid)))
	if pid == 0 {
		return "unknown", title
	}
	ph, _, _ := pOpenProcess.Call(0x1000, 0, uintptr(pid)) // PROCESS_QUERY_LIMITED_INFORMATION
	if ph == 0 {
		return "(admin program)", title
	}
	defer pCloseHandle.Call(ph)
	pb := make([]uint16, 1024)
	size := uint32(len(pb))
	if r, _, _ := pQueryImageName.Call(ph, 0, uintptr(unsafe.Pointer(&pb[0])), uintptr(unsafe.Pointer(&size))); r == 0 {
		return "unknown", title
	}
	app = strings.ToLower(filepath.Base(syscall.UTF16ToString(pb[:size])))
	if app == "lockapp.exe" {
		return "(locked)", ""
	}
	return app, title
}

type lastInputInfo struct {
	cbSize uint32
	dwTime uint32
}

func idleFor() time.Duration {
	li := lastInputInfo{cbSize: uint32(unsafe.Sizeof(lastInputInfo{}))}
	if r, _, _ := pGetLastInput.Call(uintptr(unsafe.Pointer(&li))); r == 0 {
		return 0
	}
	t, _, _ := pGetTick.Call()
	return time.Duration(uint32(t)-li.dwTime) * time.Millisecond
}

// one copy per Windows user
var mutexHandle uintptr

func singleInstance() bool {
	h, _, err := pCreateMutex.Call(0, 0, uintptr(unsafe.Pointer(u16(`Local\ZT-Activity`))))
	if h == 0 {
		return true
	}
	if errno, ok := err.(syscall.Errno); ok && errno == 183 { // ERROR_ALREADY_EXISTS
		pCloseHandle.Call(h)
		return false
	}
	mutexHandle = h
	return true
}

// ---------- the icon next to the clock (always shown while it records) ----------
type notifyIconData struct {
	CbSize           uint32
	HWnd             uintptr
	UID              uint32
	UFlags           uint32
	UCallbackMessage uint32
	HIcon            uintptr
	SzTip            [128]uint16
	DwState          uint32
	DwStateMask      uint32
	SzInfo           [256]uint16
	UVersion         uint32
	SzInfoTitle      [64]uint16
	DwInfoFlags      uint32
	GuidItem         [16]byte
	HBalloonIcon     uintptr
}
type wndClassEx struct {
	CbSize        uint32
	Style         uint32
	LpfnWndProc   uintptr
	CbClsExtra    int32
	CbWndExtra    int32
	HInstance     uintptr
	HIcon         uintptr
	HCursor       uintptr
	HbrBackground uintptr
	LpszMenuName  *uint16
	LpszClassName *uint16
	HIconSm       uintptr
}
type msg struct {
	HWnd    uintptr
	Message uint32
	WParam  uintptr
	LParam  uintptr
	Time    uint32
	X, Y    int32
	Private uint32
}

const wmTray = 0x8000 + 1 // WM_APP + 1

func trayIcon(pc string) {
	defer func() {
		if r := recover(); r != nil {
			logf("Tray icon problem: %v", r)
		}
	}()
	runtime.LockOSThread()
	inst, _, _ := pGetModule.Call(0)
	icon, _, _ := pLoadIcon.Call(0, 32516) // IDI_INFORMATION: blue (i)
	taskbarCreated, _, _ := pRegisterWinMsg.Call(uintptr(unsafe.Pointer(u16("TaskbarCreated"))))
	var nid notifyIconData
	tip := "ZT-Activity: program use on this PC is recorded for ZT-ERP (Zoom Technologies)"
	add := func(hwnd uintptr) {
		nid = notifyIconData{HWnd: hwnd, UID: 1, UFlags: 0x1 | 0x2 | 0x4, UCallbackMessage: wmTray, HIcon: icon}
		nid.CbSize = uint32(unsafe.Sizeof(nid))
		t, _ := syscall.UTF16FromString(tip)
		copy(nid.SzTip[:len(nid.SzTip)-1], t)
		pNotifyIcon.Call(0, uintptr(unsafe.Pointer(&nid))) // NIM_ADD
	}
	proc := syscall.NewCallback(func(hwnd, m, w, l uintptr) uintptr {
		switch {
		case m == wmTray && (l == 0x0202 || l == 0x0205): // left or right button up
			go pMessageBox.Call(0, uintptr(unsafe.Pointer(u16(
				"ZT-Activity is running on this PC ("+pc+").\n\nEvery minute it notes which program is in front and whether the PC is idle, "+
					"and sends this to ZT-ERP LITE of Zoom Technologies.\n\nIt does NOT record keystrokes, passwords, screenshots or files."))),
				uintptr(unsafe.Pointer(u16("ZT-Activity"))), 0x40) // MB_ICONINFORMATION
			return 0
		case taskbarCreated != 0 && m == taskbarCreated: // Explorer restarted: show the icon again
			add(hwnd)
			return 0
		}
		r, _, _ := pDefWindowProc.Call(hwnd, m, w, l)
		return r
	})
	cls := u16("ZTActivityTray")
	wc := wndClassEx{LpfnWndProc: proc, HInstance: inst, LpszClassName: cls}
	wc.CbSize = uint32(unsafe.Sizeof(wc))
	pRegisterClass.Call(uintptr(unsafe.Pointer(&wc)))
	hwnd, _, _ := pCreateWindow.Call(0, uintptr(unsafe.Pointer(cls)), uintptr(unsafe.Pointer(u16("ZT-Activity"))), 0, 0, 0, 0, 0, 0, 0, inst, 0)
	if hwnd == 0 {
		logf("Could not make the tray icon window")
		return
	}
	add(hwnd)
	var m msg
	for {
		r, _, _ := pGetMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
		if int32(r) <= 0 {
			break
		}
		pTranslateMsg.Call(uintptr(unsafe.Pointer(&m)))
		pDispatchMsg.Call(uintptr(unsafe.Pointer(&m)))
	}
	pNotifyIcon.Call(2, uintptr(unsafe.Pointer(&nid))) // NIM_DELETE
}

// ---------- the saved key: Windows DPAPI (only this Windows user on this PC can read it) ----------
type blob struct {
	n uint32
	p *byte
}

func newBlob(d []byte) *blob {
	if len(d) == 0 {
		return &blob{}
	}
	return &blob{n: uint32(len(d)), p: &d[0]}
}
func (b *blob) bytes() []byte {
	out := make([]byte, b.n)
	copy(out, unsafe.Slice(b.p, b.n))
	return out
}
func protect(d []byte) ([]byte, error) {
	var out blob
	r, _, err := pProtect.Call(uintptr(unsafe.Pointer(newBlob(d))), 0, 0, 0, 0, 1, uintptr(unsafe.Pointer(&out)))
	if r == 0 {
		return nil, err
	}
	defer pLocalFree.Call(uintptr(unsafe.Pointer(out.p)))
	return out.bytes(), nil
}
func unprotect(d []byte) ([]byte, error) {
	var out blob
	r, _, err := pUnprotect.Call(uintptr(unsafe.Pointer(newBlob(d))), 0, 0, 0, 0, 1, uintptr(unsafe.Pointer(&out)))
	if r == 0 {
		return nil, err
	}
	defer pLocalFree.Call(uintptr(unsafe.Pointer(out.p)))
	return out.bytes(), nil
}

// ---------- install / start with Windows / remove ----------
func hidden(name string, args ...string) *exec.Cmd {
	c := exec.Command(name, args...)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	return c
}

func selfInstall() (string, error) {
	me, err := os.Executable()
	if err != nil {
		return "", err
	}
	dst := exeTarget()
	if a, _ := filepath.Abs(me); strings.EqualFold(a, dst) {
		return dst, nil
	}
	os.MkdirAll(filepath.Dir(dst), 0o700)
	hidden("taskkill", "/F", "/IM", "ZT-Activity.exe", "/FI", fmt.Sprintf("PID ne %d", os.Getpid())).Run() // an older copy running from there
	src, err := os.Open(me)
	if err != nil {
		return "", err
	}
	defer src.Close()
	tmp := dst + ".new"
	f, err := os.Create(tmp)
	if err != nil {
		return "", err
	}
	if _, err := io.Copy(f, src); err != nil {
		f.Close()
		return "", err
	}
	f.Close()
	os.Remove(dst)
	return dst, os.Rename(tmp, dst)
}

// at log-on (Run key of this Windows user, needs no admin) and a Windows task every 5 minutes in case it stopped (a second copy quits at once)
func autoStart(exe string) error {
	out, err := hidden("reg", "add", `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`, "/v", "ZT-Activity", "/t", "REG_SZ", "/d", `"`+exe+`" --run`, "/f").CombinedOutput()
	if err != nil {
		return fmt.Errorf("%v %s", err, strings.TrimSpace(string(out)))
	}
	hidden("schtasks", "/Create", "/F", "/TN", taskName, "/SC", "MINUTE", "/MO", "5", "/TR", `"`+exe+`" --run`).Run()
	return nil
}

func startNow(exe string) { hidden(exe, "--run").Start() }

func uninstall() {
	hidden("reg", "delete", `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`, "/v", "ZT-Activity", "/f").Run()
	hidden("schtasks", "/Delete", "/TN", taskName, "/F").Run()
	hidden("taskkill", "/F", "/IM", "ZT-Activity.exe", "/FI", fmt.Sprintf("PID ne %d", os.Getpid())).Run()
	for _, f := range []string{cfgPath(), logPath(), statPath(), queuePath()} {
		os.Remove(f)
	}
	hidden("cmd", "/C", "ping -n 4 127.0.0.1 >nul & rmdir /S /Q \""+installDir()+"\"").Start()
}
