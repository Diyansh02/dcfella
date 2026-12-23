// What the Mac app must be able to do, and must refuse. Test builds only.
const wait = n => new Promise(r => setTimeout(r, n)), out = {}, bridge = window.webkit.messageHandlers.fella, no = async m => { try { await bridge.postMessage(m); return 'FAIL: allowed'; } catch (e) { return 'refused: ' + (e.message || e); } };
out.loaded = !!document.querySelector('.shelf'); out.status = await bridge.postMessage({ op: 'status' });
out.otherHost = await no({ op: 'sec', url: 'https://example.com/' }); out.localFile = await no({ op: 'sec', url: 'file:///etc/passwd' }); out.badOp = await no({ op: 'key' }); out.badTicker = await no({ op: 'quote', t: 'A&token=x' });
try { await fetch('https://example.com/'); out.pageFetch = 'FAIL: allowed'; } catch { out.pageFetch = 'refused'; }
try { const r = await fetch('selftest.js'); out.hidden = r.status; } catch (e) { out.hidden = 'refused'; }
try { const r = await fetch('../Info.plist'); out.outside = r.status; } catch (e) { out.outside = 'refused'; }
localStorage.clear(); location.hash = '#hub'; await wait(300); location.hash = '#make'; await wait(1500); const co = document.querySelector('#co'); out.choices = document.querySelectorAll('#cos option').length;
const was = document.querySelector('#from').textContent; co.value = 'NVDA'; co.dispatchEvent(new Event('change', { bubbles: true })); for (let i = 0; i < 60 && (document.querySelector('#from').hidden || document.querySelector('#from').textContent === was); i++) await wait(500);
out.from = document.querySelector('#from').textContent; out.reads = document.querySelector('#reads').textContent;
for (const b of document.querySelectorAll('[data-out]')) { b.click(); await wait(1500); }
document.getAnimations().forEach(a => { try { a.finish(); } catch {} }); await wait(500); // a hidden window pauses them
return JSON.stringify(out, null, 1);
