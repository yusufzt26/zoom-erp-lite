// colour maths for dark mode: a light-mode hex colour -> its dark-mode partner (tools/theme/fix.mjs)
export const hex2rgb=h=>{h=h.replace("#","");if(h.length===3)h=h.split("").map(c=>c+c).join("");return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const lin=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};
export const lum=c=>.2126*lin(c[0])+.7152*lin(c[1])+.0722*lin(c[2]);
export const cr=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
export const rgb2hsl=([r,g,b])=>{r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2;let h=0,s=0;if(M!==m){const d=M-m;s=l>.5?d/(2-M-m):d/(M+m);h=M===r?(g-b)/d+(g<b?6:0):M===g?(b-r)/d+2:(r-g)/d+4;h*=60}return [h,s,l]};
export const hsl2rgb=([h,s,l])=>{const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return [f(0),f(8),f(4)].map(v=>Math.round(v*255))};
export const toHex=c=>"#"+c.map(v=>v.toString(16).padStart(2,"0")).join("");
export const INK=hex2rgb("#e4eaee"),PANEL=hex2rgb("#1b2228");
export const isLightBg=h=>lum(hex2rgb(h))>0.6;
export const needsText=h=>cr(hex2rgb(h),PANEL)<4.5;
export function darkBg(h){const c=hex2rgb(h);let [H,S,L]=rgb2hsl(c);if(S<.1||lum(c)>.97&&S<.5){/* white / grey */return lum(c)>.97?"#1b2228":"#232c34"}S=Math.min(S,.45);let l=.24;let o;do{o=hsl2rgb([H,S,l]);l-=.01}while(cr(INK,o)<8&&l>.05);return toHex(o)}
export function darkLine(h){const c=hex2rgb(h);let [H,S]=rgb2hsl(c);if(S<.1)return "#3a4650";return toHex(hsl2rgb([H,Math.min(S,.4),.34]))}
export function darkText(h){const c=hex2rgb(h);let [H,S,L]=rgb2hsl(c);if(S<.1||L<.22&&S<.4){return L<.35?"#e4eaee":"#a9b6be"}S=Math.min(S,.8);let l=Math.max(L,.55);let o;do{o=hsl2rgb([H,S,l]);l+=.01}while(cr(o,PANEL)<6&&l<.95);return toHex(o)}
