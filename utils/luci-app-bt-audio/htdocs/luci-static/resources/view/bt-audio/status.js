'use strict';
'require view';
'require fs';

if (typeof L !== 'undefined' && L.env)
	L.env.rpctimeout = 3700;

const BT = '/usr/libexec/bt-audio';

function run(args) {
	return fs.exec(BT, args).then(function(res) {
		if (res.code !== 0 && !res.stdout)
			return 'ERROR: ' + (res.stderr || ('exit ' + res.code));
		return (res.stdout || '') + (res.stderr ? ('\n' + res.stderr) : '');
	}).catch(function(e) {
		return 'ERROR: ' + e.message;
	});
}

function section(title, body) {
	return E('fieldset', { class: 'cbi-section' }, [E('legend', {}, title)].concat(body));
}

function pre() {
	return E('pre', {
		style: 'white-space:pre-wrap;word-break:break-all;margin:6px 0 0;font-family:monospace;font-size:12px;min-height:1em;'
	}, '');
}

function setOut(node, text) {
	node.textContent = text || '';
}

const BTN_COLORS = {
	green:  'background:#28a745;color:#fff;border:1px solid #218838;min-width:58px;text-align:center;',
	blue:   'background:#007bff;color:#fff;border:1px solid #0069d9;min-width:58px;text-align:center;',
	orange: 'background:#fd7e14;color:#fff;border:1px solid #e8590c;min-width:58px;text-align:center;',
	red:    'background:#dc3545;color:#fff;border:1px solid #c82333;min-width:58px;text-align:center;',
	gray:   'background:#6c757d;color:#fff;border:1px solid #545b62;min-width:58px;text-align:center;'
};

function actionBtn(label, argsFn, out, after, color) {
	return E('button', {
		'class': 'btn',
		'style': BTN_COLORS[color] || '',
		'click': function(ev) {
			ev.preventDefault();
			setOut(out, _('Working...'));
			const args = argsFn();
			run(args).then(function(t) {
				setOut(out, t);
				if (after) after(t);
			});
		}
	}, label);
}

function parseDevices(text) {
	const out = [];
	String(text || '').split('\n').forEach(function(line) {
		const m = line.match(/^Device\s+([0-9A-Fa-f:]{17})\s+(.*)$/);
		if (m)
			out.push({ mac: m[1].toUpperCase(), name: (m[2] || '').trim() || m[1] });
	});
	return out;
}

function mergeDevices() {
	const map = {};
	for (let i = 0; i < arguments.length; i++)
		parseDevices(arguments[i]).forEach(function(d) { map[d.mac] = d; });
	return Object.keys(map).sort().map(function(k) { return map[k]; });
}

return view.extend({
	handleSave: null,
	handleSaveApply: null,
	handleReset: null,

	load: function() {
		return Promise.all([
			run(['status']), run(['paired']), run(['devices']),
			run(['audio']), run(['recordings']), run(['volume_get']),
			run(['play_status'])
		]);
	},

	render: function(data) {
		const statusOut = pre();
		const btState = E('div', {
			style: 'font-size:15px;font-weight:600;padding:7px 10px;border-radius:4px;margin-bottom:8px;'
		}, '');
		const audioOut  = pre();
		const scanOut   = pre();
		const actOut    = pre();
		const recOut    = pre();
		const filesOut  = E('div', { style: 'margin-top:6px;' });
		const playOut   = pre();
		const devList   = E('div', { style: 'margin-top:8px;' });

		setOut(statusOut, data[0]);
		function applyBtState(text) {
			const on = /Powered:\s*yes/i.test(String(text || ''));
			btState.textContent = on ? '蓝牙：已开启' : '蓝牙：未开启';
			btState.style.background = on ? '#d1fae5' : '#fee2e2';
			btState.style.color = on ? '#0f766e' : '#b91c1c';
		}
		applyBtState(data[0]);
		setOut(audioOut,  data[3]);

		function renderDevices(devs) {
			devList.textContent = '';
			if (!devs.length) {
				devList.appendChild(E('div', {
					style: 'color:#888;font-size:12px;padding:4px 0;'
				}, _('No known devices yet. Click Scan to discover nearby devices.')));
				return;
			}
			devs.forEach(function(d) {
				devList.appendChild(E('div', {
					style: 'display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #e5e7eb;flex-wrap:wrap;'
				}, [
					E('span', { style: 'flex:1;min-width:140px;font-weight:600;' }, d.name),
					E('code', { style: 'font-size:12px;color:#555;' }, d.mac),
					pairBtn('配对', function() { return d.mac; }, 'green'),
					actionBtn('连接',    function() { return ['connect', d.mac]; },    actOut, refreshAll, 'blue'),
					actionBtn('断开',    function() { return ['disconnect', d.mac]; }, actOut, refreshAll, 'orange'),
					actionBtn('删除',    function() { return ['remove', d.mac]; },     actOut, refreshAll, 'red')
				]));
			});
		}

		function refreshDevices() {
			Promise.all([ run(['devices']), run(['paired']) ]).then(function(r) {
				renderDevices(mergeDevices(r[0], r[1]));
			});
		}

		function refreshAll() {
			run(['status']).then(function(t) { setOut(statusOut, t); applyBtState(t); });
			run(['audio']).then(function(t)  { setOut(audioOut, t); });
			refreshDevices();
		}

		let pairPolling = false;
		function pollPair(mac) {
			run(['pair_status']).then(function(t) {
				const p = String(t).split('|');
				const result = p[0];
				if (result === 'running' || result === 'idle') {
					setOut(actOut, _('Pairing...') + ' ' + mac);
					setTimeout(function() { pollPair(mac); }, 1500);
				} else {
					pairPolling = false;
					if (result === 'success') {
						setOut(actOut, _('Paired') + ' ' + mac);
					} else {
						setOut(actOut, _('Pair failed') + ' ' + mac);
					}
					refreshAll();
				}
			}).catch(function() {
				setTimeout(function() { pollPair(mac); }, 1500);
			});
		}
		function pairBtn(label, macFn, color) {
			return E('button', {
				'class': 'btn',
				'style': BTN_COLORS[color] || '',
				'click': function(ev) {
					ev.preventDefault();
					const m = macFn();
					if (!m) { setOut(actOut, _('Enter MAC first')); return; }
					setOut(actOut, _('Pairing...') + ' ' + m);
					run(['pair', m]).then(function(t) {
						if (String(t).indexOf('started:') === 0 && !pairPolling) {
							pairPolling = true;
							setTimeout(function() { pollPair(m); }, 1500);
						} else if (String(t).indexOf('ERROR') === 0) {
							setOut(actOut, t);
						}
					});
				}
			}, label);
		}

		const AUTO_KEY = '__btAudioAutoTimer';
		let inFlight = false;
		let volTouched = 0;
		let awayTicks = 0;
		let curPlay = { name: '', size: 0, state: 'idle' };
		const pauseBtn = E('button', {
			'class': 'btn', 'style': BTN_COLORS.orange,
			'click': function(ev) {
				ev.preventDefault();
				run(['pause']).then(function(t) {
					const s = String(t || '');
					if (s.indexOf('ERROR') === 0) { setOut(playOut, s); return; }
					if (s.indexOf('paused') === 0) {
						curPlay.state = 'paused';
						pauseBtn.textContent = '▶ ' + _('Resume');
						pauseBtn.style = BTN_COLORS.green;
					} else if (s.indexOf('resumed') === 0) {
						curPlay.state = 'playing';
						pauseBtn.textContent = '‖ ' + _('Pause');
						pauseBtn.style = BTN_COLORS.orange;
					}
					renderFiles(String(lastFiles || ''));
					pollPlay();
				});
			}
		}, '‖ ' + _('Pause'));
		const autoChk = E('input', { type: 'checkbox', checked: true, style: 'vertical-align:middle;' });
		const lastUpd = E('span', { style: 'margin-left:10px;color:#28a745;font-size:12px;font-weight:600;' }, '');
		function stamp() {
			const d = new Date();
			const p = function(n) { return String(n).padStart(2, '0'); };
			lastUpd.textContent = '● ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
		}
		function stopAuto() {
			if (typeof window !== 'undefined' && window[AUTO_KEY]) {
				clearInterval(window[AUTO_KEY]);
				window[AUTO_KEY] = null;
			}
		}
		function startAuto() {
			stopAuto();
			if (typeof window !== 'undefined')
				window[AUTO_KEY] = setInterval(autoRefresh, 3000);
		}
		function fmtSize(b) { return b >= 1048576 ? (b/1048576).toFixed(1)+' MB' : Math.round(b/1024)+' KB'; }
		let fileList = [];
		let curIndex = -1;
		function playFile(name) {
			setOut(playOut, _('Playing...') + ' ' + name);
			run(['play', '/root/' + name]).then(function(t) {
				if (String(t).indexOf('ERROR') === 0) { setOut(playOut, t); return; }
				curIndex = fileList.indexOf(name);
				curPlay.name = name;
				curPlay.state = 'playing';
				playPoll = true;
				renderFiles(String(lastFiles || ''));
				pollPlay();
			});
		}
		function stepFile(delta) {
			if (!fileList.length) { setOut(playOut, _('No audio files in /root')); return; }
			let i = curIndex;
			if (i < 0) i = 0;
			else i = (i + delta + fileList.length) % fileList.length;
			playFile(fileList[i]);
		}
		function renderFiles(text) {
			filesOut.textContent = '';
			fileList = String(text || '').split('\n').map(function(s) { return s.trim(); }).filter(Boolean);
			if (!fileList.length) {
				filesOut.appendChild(E('div', { style: 'color:#888;font-size:12px;padding:4px 0;' }, _('No audio files in /root')));
				return;
			}
			fileList.forEach(function(name) {
				const busy = (curPlay.state === 'playing' || curPlay.state === 'paused') && curPlay.name === name;
				const active = busy;
				const row = E('div', {
					'style': 'display:flex;align-items:center;gap:8px;padding:7px 9px;margin:3px 0;border-radius:4px;cursor:pointer;' +
						(active ? 'background:#d1fae5;border:1px solid #0f766e;color:#0f766e;' : 'background:#f8f9fa;border:1px solid #dee2e6;color:#333;'),
					'title': active ? _('Click to stop') : _('Click to play'),
					'click': function(ev) {
						ev.preventDefault();
						if (active) {
							run(['play_stop']).then(function() {
								curPlay.state = 'idle';
								curIndex = -1;
								renderFiles(String(lastFiles || ''));
								applyPlay('idle||0|0');
							});
						} else {
							playFile(name);
						}
					}
				}, [
					E('span', { style: 'font-size:14px;' }, active ? (curPlay.state === 'paused' ? '‖' : '■') : '▶'),
					E('span', { style: 'flex:1;min-width:0;word-break:break-all;font-family:monospace;font-size:12px;font-weight:600;' }, name)
				]);
				filesOut.appendChild(row);
			});
		}
		let lastFiles = data[4];
		function applyPlay(text) {
			const p = String(text || '').split('|');
			curPlay.state = p[0] || 'idle';
			curPlay.name  = p[1] || '';
			curPlay.size  = parseInt(p[2], 10) || 0;
			const done    = parseInt(p[3], 10) || 0;
			if (curPlay.state === 'converting') {
				setOut(playOut, _('Converting') + ': ' + curPlay.name + ' …');
			} else if (curPlay.state === 'playing') {
				const pct = curPlay.size > 0 ? (done / curPlay.size * 100) : 0;
				setOut(playOut, _('Playing') + ': ' + curPlay.name + '\n' + pct.toFixed(0) + '%  ·  ' + fmtSize(done) + ' / ' + fmtSize(curPlay.size));
			} else if (curPlay.state === 'paused') {
				const pct = curPlay.size > 0 ? (done / curPlay.size * 100) : 0;
				setOut(playOut, _('Paused') + ': ' + curPlay.name + '\n' + pct.toFixed(0) + '%  ·  ' + fmtSize(done) + ' / ' + fmtSize(curPlay.size));
			} else if (curPlay.state === 'done') {
				setOut(playOut, _('Finished') + ': ' + curPlay.name);
			} else if (curPlay.state === 'failed') {
				setOut(playOut, _('Play failed') + ': ' + curPlay.name);
			} else {
				setOut(playOut, _('Idle') + ' — ' + _('Click a file above to play'));
			}
			if (curPlay.state === 'paused') {
				pauseBtn.textContent = '▶ ' + _('Resume');
				pauseBtn.style = BTN_COLORS.green;
			} else {
				pauseBtn.textContent = '‖ ' + _('Pause');
				pauseBtn.style = BTN_COLORS.orange;
			}
		}
		let playPoll = false;
		function pollPlay() {
			run(['play_status']).then(function(t) {
				applyPlay(t);
				const p = String(t || '').split('|');
				if (p[0] === 'playing' || p[0] === 'paused' || p[0] === 'converting') {
					if (!playPoll) { playPoll = true; renderFiles(String(lastFiles || '')); }
					setTimeout(pollPlay, 1000);
				} else if (playPoll) {
					playPoll = false;
					curIndex = -1;
					renderFiles(String(lastFiles || ''));
				}
			}).catch(function() { setTimeout(pollPlay, 2000); });
		}
		function autoRefresh() {
			if (typeof document !== 'undefined' && !document.body.contains(statusOut)) {
				if (++awayTicks >= 3) { stopAuto(); awayTicks = 0; }
				return;
			}
			awayTicks = 0;
			if (!autoChk.checked || inFlight) return;
			inFlight = true;
			Promise.all([
				run(['status']), run(['devices']), run(['recordings']), run(['volume_get'])
			]).then(function(r) {
				setOut(statusOut, r[0]);
				applyBtState(r[0]);
				renderDevices(mergeDevices(r[1]));
				lastFiles = r[2];
				if (curPlay.state !== 'playing') renderFiles(r[2]);
				if (Date.now() - volTouched > 2000) applyVol(r[3]);
				stamp();
			}).catch(function(){}).then(function() {
				inFlight = false;
			});
		}
		autoChk.addEventListener('change', function() {
			if (autoChk.checked) startAuto();
			else stopAuto();
		});

		renderDevices(mergeDevices(data[1], data[2]));
		renderFiles(data[4]);
		applyPlay(data[6]);

		const ctrl = section(_('Controller Status'), [
			btState,
			E('div', { style: 'margin-bottom:8px;' }, [
				actionBtn(_('Refresh'), function() { return ['status']; }, statusOut, refreshDevices, 'gray'), ' ',
				actionBtn(_('Power On'),  function() { return ['power', 'on']; },  statusOut, refreshAll, 'green'), ' ',
				actionBtn(_('Power Off'), function() { return ['power', 'off']; }, statusOut, refreshAll, 'red')
			]),
			E('div', { style: 'font-size:12px;color:#555;margin-bottom:6px;' }, [
				autoChk, ' ', _('Auto refresh (3s)'), lastUpd
			]),
			statusOut
		]);

		const mac = E('input', { type: 'text', placeholder: 'XX:XX:XX:XX:XX:XX', style: 'width:180px;font-family:monospace;' });
		const getMac = function() { return mac.value.trim(); };

		const devSec = section(_('Known Devices'), [
			E('div', { style: 'margin-bottom:8px;' }, [
				actionBtn(_('Scan (15s)'), function() { return ['scan']; }, scanOut, refreshDevices, 'blue'), ' ',
				actionBtn(_('Refresh List'), function() { return ['devices']; }, actOut, refreshDevices, 'gray')
			]),
			devList,
			actOut,
			scanOut,
			E('div', { style: 'margin-top:10px;padding-top:8px;border-top:1px dashed #ddd;font-size:12px;' }, [
				'手动输入 MAC（备用）：', mac, ' ',
				pairBtn('配对并信任', getMac, 'green'), ' ',
				actionBtn('连接',      function() { return ['connect', getMac()]; }, actOut, refreshAll, 'blue'), ' ',
				actionBtn('删除',       function() { return ['remove', getMac()]; },   actOut, refreshAll, 'red')
			])
		]);

		let volValue = 50;
		let volMuted = false;
		const volLabel = E('span', {
			style: 'display:inline-block;min-width:46px;text-align:center;font-weight:600;font-size:15px;'
		}, String(volValue));
		function applyVol(text) {
			const v = String(text || '').trim().split(/\s+/);
			const n = parseInt(v[v.length - 1], 10);
			if (!isNaN(n)) volValue = n;
			volMuted = String(text || '').indexOf('MUTE') === 0;
			volLabel.textContent = String(volValue) + (volMuted ? ' 🔇' : '');
		}
		applyVol(data[5]);
		function setVolume(n) {
			n = Math.max(0, Math.min(100, n));
			volTouched = Date.now();
			volValue = n;
			volLabel.textContent = String(n) + (volMuted ? ' 🔇' : '');
			run(['volume', String(n)]).then(function(t) { setOut(audioOut, t); });
		}
		function volBtn(label, delta) {
			return E('button', {
				'class': 'btn',
				style: 'min-width:38px;font-size:16px;font-weight:600;background:#007bff;color:#fff;border:1px solid #0069d9;',
				'click': function(ev) { ev.preventDefault(); setVolume(volValue + delta); }
			}, label);
		}
		const audioSec = section(_('A2DP Audio'), [
			E('div', { style: 'margin-bottom:8px;display:flex;align-items:center;gap:8px;' }, [
				'音量：', volBtn('−', -5), volLabel, volBtn('＋', 5)
			]),
			E('div', { style: 'margin-bottom:8px;' }, [
				actionBtn(_('Mute'),   function() { return ['mute', 'on']; },  audioOut, function(){ volTouched = Date.now(); volMuted = true;  volLabel.textContent = String(volValue) + ' 🔇'; }, 'orange'), ' ',
				actionBtn(_('Unmute'), function() { return ['mute', 'off']; }, audioOut, function(){ volTouched = Date.now(); volMuted = false; volLabel.textContent = String(volValue); }, 'green')
			]),
			audioOut
		]);

		const secs = E('input', { type: 'number', value: '30', min: '1', max: '3600', style: 'width:70px;' });
		const recName = E('input', { type: 'text', placeholder: _('留空=用歌名/时间戳'), style: 'width:170px;' });
		const progWrap = E('div', { style: 'display:none;margin:8px 0 4px;' });
		const progTrack = E('div', { style: 'width:220px;max-width:100%;height:10px;background:#e5e7eb;border-radius:5px;overflow:hidden;' });
		const progFill = E('div', { style: 'width:0%;height:100%;background:#0f766e;transition:width .4s linear;' });
		progTrack.appendChild(progFill);
		progWrap.appendChild(progTrack);
		const progText = E('div', { style: 'font-size:12px;color:#555;margin-top:3px;' }, '');
		progWrap.appendChild(progText);
		let polling = false;
		const BYTES_PER_SEC = 44100 * 2 * 2;
		function baseName(p) { p = String(p || ''); return p.split('/').pop(); }
		function setProgress(pct, text, color) {
			progWrap.style.display = 'block';
			progFill.style.width = Math.max(0, Math.min(100, pct)).toFixed(1) + '%';
			progFill.style.background = color || '#0f766e';
			progText.textContent = text || '';
		}
		function pollRecord() {
			run(['record_status']).then(function(t) {
				const p = String(t).split('|');
				const result = p[0];
				const name = baseName(p[1]);
				const bytes = parseInt(p[2], 10) || 0;
				const dur = parseInt(p[3], 10) || 0;
				const expected = dur * BYTES_PER_SEC;
				if (result === 'running') {
					const pct = expected > 0 ? (bytes / expected * 100) : 0;
					const left = dur > 0 ? Math.max(0, dur - Math.round(bytes / BYTES_PER_SEC)) : 0;
					setOut(recOut, _('Recording...') + ' ' + name);
					setProgress(pct, pct.toFixed(0) + '%  ·  ' + fmtSize(bytes) + '  ·  ' + _('remaining') + ' ' + left + 's');
					setTimeout(pollRecord, 1000);
				} else if (result === 'done') {
					polling = false;
					setOut(recOut, name + '  ' + fmtSize(bytes));
					setProgress(100, _('Done') + '  ' + fmtSize(bytes), '#0f766e');
					run(['recordings']).then(function(f) { lastFiles = f; renderFiles(f); });
				} else if (result === 'failed') {
					polling = false;
					setOut(recOut, _('Record failed') + ': ' + name);
					setProgress(100, _('No audio captured - is the phone playing?'), '#dc2626');
					run(['recordings']).then(function(f) { lastFiles = f; renderFiles(f); });
				} else {
					setTimeout(pollRecord, 2000);
				}
			}).catch(function() {
				setTimeout(pollRecord, 2000);
			});
		}
		const recSec = section(_('A2DP Recording'), [
			E('div', { style: 'margin-bottom:8px;' }, [
				'秒数：', secs, '　文件名(可选)：', recName, ' ',
				actionBtn(_('Start Recording'), function() {
					return ['record', String(secs.value), String(recName.value || '')];
				}, recOut, function(t) {
					if (String(t).indexOf('started:') === 0 && !polling) {
						setOut(recOut, _('Recording...') + ' ' + String(t).slice(8));
						setProgress(0, '0%');
						polling = true;
						setTimeout(pollRecord, 1000);
					}
				}, 'blue')
			]),
			E('p', { style: 'font-size:12px;color:#888;margin:6px 0;' }, '需手机正在推流。文件名留空则自动用歌名，取不到用时间戳。'),
			progWrap,
			recOut,
			E('div', { style: 'margin-top:10px;padding-top:8px;border-top:1px dashed #ddd;font-size:12px;color:#555;' }, [
				_('Click a file to play, click again to stop. Requires a connected A2DP sink.')
			]),
			E('div', { style: 'display:flex;gap:8px;margin:8px 0 4px;flex-wrap:wrap;' }, [
				E('button', {
					'class': 'btn', 'style': BTN_COLORS.blue,
					'click': function(ev) { ev.preventDefault(); stepFile(-1); }
				}, '⏮ ' + _('Prev')),
				pauseBtn,
				E('button', {
					'class': 'btn', 'style': BTN_COLORS.blue,
					'click': function(ev) { ev.preventDefault(); stepFile(1); }
				}, _('Next') + ' ⏭')
			]),
			playOut,
			filesOut
		]);

		stamp();
		startAuto();
		pollPlay();
		return E('div', {}, [ ctrl, devSec, audioSec, recSec ]);
	}
});
