var Colors = require('./colors');

/** A trail's name from its GPX file's name: "coast-flyer-two.gpx" becomes "coast flyer two". */
function trailName(fileName) {
	return (fileName || '').replace(/\.gpx$/i, '').replace(/[-_]+/g, ' ').trim();
}

function DmgMap(map, maps) {
    var markers = {};

	this.zoomToBounds = function(b) {
		var ne = new maps.LatLng(b.n, b.e);
	    var sw = new maps.LatLng(b.s, b.w);
	    map.fitBounds(new maps.LatLngBounds(sw, ne));
	};

	// A clickable marker with a title, kept off the optimized canvas, is a focusable button Google Maps names by
	// its title, so the keyboard can reach it (#134).
	this.markLocation = function(l) {
		let p = l.location;
		var loc = new maps.LatLng(p.lat, p.lon);
		var mark = new maps.Marker({
			position: loc,
			title: l.title || trailName(l.fileName),
			clickable: true,
			draggable: false,
			optimized: false
		});
		mark.setMap(map);
		return mark;
	};
}

module.exports = DmgMap;



