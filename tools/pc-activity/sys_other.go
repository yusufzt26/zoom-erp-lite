//go:build !windows

package main

import "time"

// Stand-ins so the program can be built and tested on Linux; the real ones are in sys_windows.go.
func openConsole(string)                 {}
func protect(d []byte) ([]byte, error)   { return append([]byte("T:"), d...), nil }
func unprotect(d []byte) ([]byte, error) { return d[2:], nil }
func selfInstall() (string, error)       { return exeTarget(), nil }
func autoStart(string) error             { return nil }
func startNow(string)                    {}
func uninstall()                         {}
func singleInstance() bool               { return true }
func trayIcon(string)                    {}
func foreground() (string, string)       { return "test.exe", "test" }
func idleFor() time.Duration             { return 0 }
