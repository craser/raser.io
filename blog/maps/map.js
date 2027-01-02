var Colors = require('./colors');

/** A trail's name from its GPX file's name: "coast-flyer-two.gpx" becomes "coast flyer two". */
function trailName(fileName) {
	return (fileName || '').replace(/\.gpx$/i, '').replace(/[-_]+/g, ' ').trim();
}

function DmgMap(map, maps) {
    var markers = {};

	// padding, in pixels, keeps the bounds clear of the map's edges, e.g. { bottom: 240 } where something covers it.
	this.zoomToBounds = function(b, padding) {
		var ne = new maps.LatLng(b.n, b.e);
	    var sw = new maps.LatLng(b.s, b.w);
	    map.fitBounds(new maps.LatLngBounds(sw, ne), padding);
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

	// Points are shaped { latitude, longitude }, as GpxParser reads them.
	this.renderTrack = function(points, color) {
		return new maps.Polyline({
			path: points.map(function(p) { return new maps.LatLng(p.latitude, p.longitude); }),
			strokeColor: color || Colors.getDefaultColor(),
			map: map
		});
	};

	// A marker that only shows where a point is, e.g. the one under the pointer on the elevation chart.
	this.markPoint = function(p) {
		var mark = new maps.Marker({
			position: new maps.LatLng(p.latitude, p.longitude),
			clickable: false,
			draggable: false
		});
		mark.setMap(map);
		return mark;
	};

	this.removeMark = function(mark) {
		mark.setMap(null);
	};
}

module.exports = DmgMap;



