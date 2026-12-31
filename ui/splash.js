const $ = i => document.getElementById(i);
host.onUpdate(s => { $('t').textContent = s.text; $('i').style.width = (s.state === 'installing' ? 100 : s.percent || 0) + '%'; if (s.state === 'installing') $('s').hidden = true; });
$('s').onclick = () => host.skip();
