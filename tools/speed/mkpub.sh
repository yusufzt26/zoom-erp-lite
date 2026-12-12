# copy public/ of a checkout into $2 with zpoMain timing + eval hook
rm -rf "$2"; cp -r "$1/public" "$2"
sed -i 's/function runMain(b){try{zpoMain(b)}finally{/function runMain(b){const __t=performance.now();try{zpoMain(b)}finally{window.__zm=[__t,performance.now()];/' "$2/index.html"
sed -i 's/function zpoMain(BOOT){/function zpoMain(BOOT){window.__ev=s=>eval(s);/' "$2/index.html"
grep -c '__zm=\|__ev=' "$2/index.html"
