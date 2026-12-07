'use strict';
'require baseclass';
'require fs';
'require uci';
'require poll';

var STATUS_FILE = '/tmp/cputemp.status';
var history = [];
var current = null;
var pollRegistered = false;
var SCALE = [
	[40, 41, 128, 185],
	[48, 26, 188, 156],
	[52, 46, 204, 113],
	[56, 241, 196, 15],
	[60, 230, 126, 34],
	[64, 231, 76, 60],
	[72, 192, 57, 43]
];
function tempColor(t) {
	if (t <= SCALE[0][0])
		return 'rgb(' + SCALE[0][1] + ',' + SCALE[0][2] + ',' + SCALE[0][3] + ')';
	for (var i = 1; i < SCALE.length; i++) {
		if (t <= SCALE[i][0]) {
			var a = SCALE[i - 1], b = SCALE[i];
			var f = (t - a[0]) / (b[0] - a[0]);
			return 'rgb(' + Math.round(a[1] + (b[1] - a[1]) * f) + ',' +
				Math.round(a[2] + (b[2] - a[2]) * f) + ',' +
				Math.round(a[3] + (b[3] - a[3]) * f) + ')';
		}
	}
	var z = SCALE[SCALE.length - 1];
	return 'rgb(' + z[1] + ',' + z[2] + ',' + z[3] + ')';
}

return baseclass.extend({
	title: _('CPU 温控'),

	load: function() {
		return Promise.all([
			uci.load('cputemp'),
			L.resolveDefault(fs.read(STATUS_FILE), '')
		]);
	},

	render: function(data) {
		var s = data[1] || '';

		this.thresholds = [
			parseInt(uci.get('cputemp', 'main', 'temp_l1'), 10) || 52,
			parseInt(uci.get('cputemp', 'main', 'temp_l2'), 10) || 56,
			parseInt(uci.get('cputemp', 'main', 'temp_l3'), 10) || 60,
			parseInt(uci.get('cputemp', 'main', 'temp_l4'), 10) || 64
		];

		var grid = E('div', { 'style': 'display:flex;flex-wrap:wrap;gap:10px;margin:4px 0' });
		this.tempVal = E('div', { 'style': 'font-size:24px;font-weight:bold;color:#2c3e50' }, '--');
		this.levelVal = E('div', { 'style': 'font-size:24px;font-weight:bold;color:#2c3e50' }, '--');
		this.freqVal = E('div', { 'style': 'font-size:24px;font-weight:bold;color:#2c3e50' }, '--');
		grid.appendChild(E('div', { 'style': 'flex:1;min-width:90px;text-align:center' }, [
			E('div', { 'style': 'font-size:12px;color:#888' }, _('CPU 温度')), this.tempVal ]));
		grid.appendChild(E('div', { 'style': 'flex:1;min-width:90px;text-align:center' }, [
			E('div', { 'style': 'font-size:12px;color:#888' }, _('当前档位')), this.levelVal ]));
		grid.appendChild(E('div', { 'style': 'flex:1;min-width:90px;text-align:center' }, [
			E('div', { 'style': 'font-size:12px;color:#888' }, _('频率上限')), this.freqVal ]));

		this.canvas = E('canvas', { 'width': '640', 'height': '160', 'style': 'width:100%;height:160px;border:1px solid #dcdcdc;border-radius:6px' });
		this.hintVal = E('div', { 'style': 'font-size:12px;color:#888;margin:4px 0' }, '--');

		current = this;
		if (!pollRegistered) {
			poll.add(function() {
				return fs.read(STATUS_FILE).then(function(v) {
					if (current)
						current.update(v);
				}).catch(function() {});
			}, 2);
			pollRegistered = true;
		}

		this.update(s);

		return E('div', {}, [ grid, this.canvas, this.hintVal ]);
	},

	update: function(s) {
		var kv = {};
		s.trim().split(/\s+/).forEach(function(pair) {
			var p = pair.split('=');
			if (p.length === 2) kv[p[0]] = p[1];
		});
		var t = parseInt(kv.temp, 10) || 0;
		var lvl = parseInt(kv.level, 10) || 0;
		var freq = parseInt(kv.freq, 10) || 0;
		if (t > 0) {
			this.tempVal.textContent = t + ' ℃';
			this.tempVal.style.color = t >= 72 ? '#e74c3c' : (t >= 64 ? '#e67e22' : '#2c3e50');
			this.levelVal.textContent = _('档位') + ' ' + lvl;
			this.freqVal.textContent = (freq / 1000000).toFixed(1) + ' GHz';
			history.push({ t: t, f: freq / 1000000 });
			if (history.length > 60) history.shift();
		}
		this.draw();

		var next = -1;
		for (var i = 0; i < this.thresholds.length; i++) {
			if (this.thresholds[i] > t) { next = this.thresholds[i]; break; }
		}
		this.hintVal.textContent = next > 0
			? _('距下一档降频还有 ') + (next - t) + '℃'
			: _('已达最高降频档');
	},

	draw: function() {
		var c = this.canvas;
		if (!c || !c.getContext)
			return;
		var ctx = c.getContext('2d');
		var W = c.width, H = c.height;
		var L = 48, R = 10, T = 10, B = 10;
		var data = history;
		if (data.length < 2)
			return;

		var i, v, lo = data[0].t, hi = data[0].t;
		for (i = 0; i < data.length; i++) {
			if (data[i].t < lo) lo = data[i].t;
			if (data[i].t > hi) hi = data[i].t;
		}
		var pad = Math.max(2, (hi - lo) * 0.4);
		var minT = Math.floor(lo - pad);
		var maxT = Math.ceil(hi + pad);
		if (maxT - minT < 10) {
			var mid = (minT + maxT) / 2;
			minT = Math.floor(mid - 5);
			maxT = Math.ceil(mid + 5);
		}
		var py = function(t) { return T + (maxT - t) * (H - T - B) / (maxT - minT); };
		var px = function(n) { return L + n * (W - L - R) / (data.length - 1); };
		ctx.clearRect(0, 0, W, H);

		ctx.font = '11px sans-serif';
		ctx.textAlign = 'right';
		for (i = 0; i <= 4; i++) {
			var gv = minT + (maxT - minT) * i / 4;
			var gy = py(gv);
			ctx.strokeStyle = '#ececec';
			ctx.lineWidth = 1;
			ctx.beginPath(); ctx.moveTo(L, gy); ctx.lineTo(W - R, gy); ctx.stroke();
			ctx.fillStyle = '#999';
			ctx.fillText(Math.round(gv) + '℃', L - 4, gy + 4);
		}

		ctx.textAlign = 'left';
		for (i = 0; i < this.thresholds.length; i++) {
			v = this.thresholds[i];
			if (v <= minT || v >= maxT)
				continue;
			var ty = py(v);
			ctx.strokeStyle = '#f0b7b0';
			ctx.setLineDash([4, 3]);
			ctx.lineWidth = 1;
			ctx.beginPath(); ctx.moveTo(L, ty); ctx.lineTo(W - R, ty); ctx.stroke();
			ctx.setLineDash([]);
			ctx.fillStyle = '#c0392b';
			ctx.fillText(v + '℃', L + 3, ty - 3);
		}

		ctx.lineWidth = 2;
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		for (i = 1; i < data.length; i++) {
			var segT = (data[i - 1].t + data[i].t) / 2;
			ctx.strokeStyle = tempColor(segT);
			ctx.beginPath();
			ctx.moveTo(px(i - 1), py(data[i - 1].t));
			ctx.lineTo(px(i), py(data[i].t));
			ctx.stroke();
		}

		var last = data[data.length - 1].t;
		ctx.fillStyle = tempColor(last);
		ctx.beginPath();
		ctx.arc(px(data.length - 1), py(last), 3, 0, Math.PI * 2);
		ctx.fill();
	}
});
