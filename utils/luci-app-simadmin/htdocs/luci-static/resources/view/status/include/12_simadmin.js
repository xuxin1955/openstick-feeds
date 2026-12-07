'use strict';
'require baseclass';

var base = 'http://' + window.location.hostname + ':3000/';
var frame = null;
var holder = null;
var timer = null;
var down = false;

function probe() {
	if (!frame || !frame.isConnected)
		return;
	fetch(base, { mode: 'no-cors', cache: 'no-store' }).then(function() {
		if (down) {
			down = false;
			frame.src = base;
		}
	}).catch(function() {
		down = true;
	});
}

function watch() {
	if (!timer)
		timer = setInterval(probe, 5000);
}

return baseclass.extend({
	title: _('SimAdmin'),

	load: function() {
		return Promise.resolve();
	},

	render: function() {
		if (!frame) {
			frame = E('iframe', {
				'src': base,
				'title': 'SimAdmin',
				'style': 'width:100%;height:70vh;min-height:320px;border:0;display:block;background:#fff',
				'allow': 'clipboard-read; clipboard-write; fullscreen'
			});
			holder = E('div', {
				'style': 'height:70vh;min-height:320px;background:#fff;overflow:hidden'
			}, [frame]);
		}
		watch();
		return holder.isConnected ? null : holder;
	}
});
