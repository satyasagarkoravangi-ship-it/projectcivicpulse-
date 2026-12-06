(function () {
  'use strict';

  var DEFAULT_LAT = 19.0760;
  var DEFAULT_LNG = 72.8777;
  var DEFAULT_LABEL = 'Mumbai Central';

  var state = {
    apiLoaded: false,
    apiLoading: false,
    submitLat: DEFAULT_LAT,
    submitLng: DEFAULT_LNG,
    submitQuery: DEFAULT_LAT + ',' + DEFAULT_LNG,
    submitLabel: DEFAULT_LABEL + ' (' + DEFAULT_LAT.toFixed(4) + ', ' + DEFAULT_LNG.toFixed(4) + ')',
    submitMapType: 'm',
    trackLat: DEFAULT_LAT,
    trackLng: DEFAULT_LNG,
    trackQuery: DEFAULT_LAT + ',' + DEFAULT_LNG,
    trackLabel: 'GPS: ' + DEFAULT_LAT.toFixed(4) + ', ' + DEFAULT_LNG.toFixed(4),
    trackMapType: 'm',
    submitMap: null,
    submitMarker: null,
    trackMap: null,
    trackMarker: null,
    gpsWatchId: null
  };

  var GOV_MAP_STYLE = [
    { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
    { featureType: 'transit', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] }
  ];

  function $(id) {
    return document.getElementById(id);
  }

  function getApiKey() {
    if (window.CIVICPULSE_GOOGLE_MAPS_API_KEY) {
      return String(window.CIVICPULSE_GOOGLE_MAPS_API_KEY).trim();
    }
    var meta = document.querySelector('meta[name="google-maps-api-key"]');
    return meta ? String(meta.getAttribute('content') || '').trim() : '';
  }

  function mapTypeToJsApi(code) {
    if (code === 'k') return 'satellite';
    if (code === 'h') return 'hybrid';
    return 'roadmap';
  }

  function buildEmbedUrl(query, mapType, zoom) {
    return (
      'https://maps.google.com/maps?q=' +
      encodeURIComponent(query) +
      '&t=' +
      encodeURIComponent(mapType || 'm') +
      '&z=' +
      (zoom || 15) +
      '&output=embed'
    );
  }

  function buildExternalUrl(query) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
  }

  function buildDirectionsUrl(query) {
    return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(query);
  }

  function parseCoords(text) {
    var m = String(text || '').trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (!m) return null;
    var lat = parseFloat(m[1]);
    var lng = parseFloat(m[2]);
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    return { lat: lat, lng: lng };
  }

  function updateSubmitView() {
    var labelEl = $('submitGmapLabel');
    var iframeEl = $('submitGoogleMapIframe');
    var extLink = $('openExternalMap');

    if (labelEl) {
      labelEl.textContent = 'Google Maps: ' + state.submitLabel;
    }
    if (extLink) {
      extLink.href = buildExternalUrl(state.submitQuery);
      extLink.classList.remove('hidden');
    }

    if (state.apiLoaded && state.submitMap && state.submitMarker && window.google && window.google.maps) {
      var pos = { lat: state.submitLat, lng: state.submitLng };
      state.submitMarker.setPosition(pos);
      state.submitMap.panTo(pos);
      state.submitMap.setMapTypeId(mapTypeToJsApi(state.submitMapType));
    } else if (iframeEl) {
      var nextUrl = buildEmbedUrl(state.submitQuery, state.submitMapType, 15);
      if (iframeEl.getAttribute('src') !== nextUrl) {
        iframeEl.setAttribute('src', nextUrl);
      }
    }
  }

  function updateTrackingView() {
    var coordsEl = $('googleMapCoordsLabel');
    var extLink = $('googleMapExtLink');
    var dirLink = $('googleMapDirectionsLink');
    var iframeEl = $('googleMapIframe');

    if (coordsEl) {
      coordsEl.textContent = state.trackLabel;
    }
    if (extLink) {
      extLink.href = buildExternalUrl(state.trackQuery);
    }
    if (dirLink) {
      dirLink.href = buildDirectionsUrl(state.trackQuery);
    }

    if (state.apiLoaded && state.trackMap && state.trackMarker && window.google && window.google.maps) {
      var pos = { lat: state.trackLat, lng: state.trackLng };
      state.trackMarker.setPosition(pos);
      state.trackMap.panTo(pos);
      state.trackMap.setMapTypeId(mapTypeToJsApi(state.trackMapType));
    } else if (iframeEl) {
      var nextUrl = buildEmbedUrl(state.trackQuery, state.trackMapType, 14);
      if (iframeEl.getAttribute('src') !== nextUrl) {
        iframeEl.setAttribute('src', nextUrl);
      }
    }
  }

  function setSubmitLocation(lat, lng, label, statusText) {
    var latVal = Number(lat);
    var lngVal = Number(lng);
    if (isNaN(latVal) || isNaN(lngVal)) return;

    state.submitLat = +latVal.toFixed(6);
    state.submitLng = +lngVal.toFixed(6);
    state.submitQuery = state.submitLat + ',' + state.submitLng;
    state.submitLabel = (label ? label + ' ' : '') + '(' + state.submitLat.toFixed(4) + ', ' + state.submitLng.toFixed(4) + ')';

    var latInput = $('compLat');
    var lngInput = $('compLng');
    var statusEl = $('gpsStatus');

    if (latInput) latInput.value = state.submitLat.toFixed(6);
    if (lngInput) lngInput.value = state.submitLng.toFixed(6);
    if (statusEl && statusText) statusEl.textContent = statusText;

    updateSubmitView();
  }

  function searchSubmitQuery(rawQuery) {
    var query = String(rawQuery || '').trim();
    if (!query) return;

    var coords = parseCoords(query);
    if (coords) {
      setSubmitLocation(coords.lat, coords.lng, 'Pinned', 'Google Maps coordinates set');
      return;
    }

    var landmarkInput = $('compLandmark');
    if (landmarkInput && !landmarkInput.value.trim()) {
      landmarkInput.value = query;
    }

    if (state.apiLoaded && window.google && window.google.maps && window.google.maps.Geocoder) {
      var geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ address: query }, function (results, status) {
        if (status === 'OK' && results && results[0]) {
          var loc = results[0].geometry.location;
          setSubmitLocation(loc.lat(), loc.lng(), results[0].formatted_address, 'Pinned via Google Maps');
        } else {
          state.submitQuery = query;
          state.submitLabel = query;
          updateSubmitView();
        }
      });
    } else {
      state.submitQuery = query;
      state.submitLabel = query;
      var statusEl = $('gpsStatus');
      if (statusEl) statusEl.textContent = 'Google Map centered on: ' + query;
      updateSubmitView();
    }
  }

  function focusTrackingLocation(latOrQuery, lng, label) {
    if (typeof latOrQuery === 'number' || (typeof latOrQuery === 'string' && !isNaN(Number(latOrQuery)) && lng !== undefined)) {
      var latVal = Number(latOrQuery);
      var lngVal = Number(lng);
      state.trackLat = +latVal.toFixed(6);
      state.trackLng = +lngVal.toFixed(6);
      state.trackQuery = state.trackLat + ',' + state.trackLng;
      state.trackLabel = (label ? label + ' • ' : 'GPS: ') + state.trackLat.toFixed(4) + ', ' + state.trackLng.toFixed(4);
      updateTrackingView();
      return;
    }

    var query = String(latOrQuery || '').trim();
    if (!query) return;

    var coords = parseCoords(query);
    if (coords) {
      focusTrackingLocation(coords.lat, coords.lng, label || 'GPS');
      return;
    }

    if (state.apiLoaded && window.google && window.google.maps && window.google.maps.Geocoder) {
      var geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ address: query }, function (results, status) {
        if (status === 'OK' && results && results[0]) {
          var loc = results[0].geometry.location;
          focusTrackingLocation(loc.lat(), loc.lng(), results[0].formatted_address);
        } else {
          state.trackQuery = query;
          state.trackLabel = 'Google Maps: ' + query;
          updateTrackingView();
        }
      });
    } else {
      state.trackQuery = query;
      state.trackLabel = 'Google Maps: ' + query;
      updateTrackingView();
    }
  }

  function toggleSubmitMapMode(mode) {
    var gmapWrap = $('submitGoogleMapWrap');
    var gridMap = $('submitCityMap');
    var gBtn = $('submitModeGoogleBtn');
    var cBtn = $('submitModeGridBtn');
    if (!gmapWrap || !gridMap) return;

    var isGrid = mode === 'grid';
    gmapWrap.classList.toggle('hidden', isGrid);
    gridMap.classList.toggle('hidden', !isGrid);
    if (gBtn) gBtn.className = 'btn btn-sm ' + (isGrid ? 'btn-outline' : 'btn-primary');
    if (cBtn) cBtn.className = 'btn btn-sm ' + (isGrid ? 'btn-primary' : 'btn-outline');
  }

  function toggleTrackingMapMode(mode) {
    var stage = $('liveMapStage');
    var gmapWrap = $('googleMapFrameWrap');
    var iBtn = $('mapModeInteractiveBtn');
    var gBtn = $('mapModeGoogleBtn');
    if (!stage || !gmapWrap) return;

    var isGoogle = mode !== 'interactive';
    stage.classList.toggle('hidden', isGoogle);
    gmapWrap.classList.toggle('hidden', !isGoogle);
    if (gBtn) gBtn.className = 'btn btn-sm ' + (isGoogle ? 'btn-primary' : 'btn-outline');
    if (iBtn) iBtn.className = 'btn btn-sm ' + (isGoogle ? 'btn-outline' : 'btn-primary');
  }

  function initGoogleMapsJsApi() {
    if (!window.google || !window.google.maps) return;
    state.apiLoaded = true;

    var submitCanvas = $('submitGoogleMapCanvas');
    var submitIframe = $('submitGoogleMapIframe');
    if (submitCanvas) {
      submitCanvas.classList.remove('hidden');
      if (submitIframe) submitIframe.classList.add('hidden');

      state.submitMap = new window.google.maps.Map(submitCanvas, {
        center: { lat: state.submitLat, lng: state.submitLng },
        zoom: 15,
        styles: GOV_MAP_STYLE,
        mapTypeControl: false,
        streetViewControl: false
      });

      state.submitMarker = new window.google.maps.Marker({
        position: { lat: state.submitLat, lng: state.submitLng },
        map: state.submitMap,
        draggable: true,
        title: 'Drag to exact issue location'
      });

      state.submitMap.addListener('click', function (ev) {
        setSubmitLocation(ev.latLng.lat(), ev.latLng.lng(), 'Pinned', 'Pinned on Google Map');
      });

      state.submitMarker.addListener('dragend', function (ev) {
        setSubmitLocation(ev.latLng.lat(), ev.latLng.lng(), 'Pinned', 'Pin adjusted on Google Map');
      });

      var submitSearchEl = $('gmapSearchInput');
      if (submitSearchEl && window.google.maps.places) {
        var submitAuto = new window.google.maps.places.Autocomplete(submitSearchEl);
        submitAuto.addListener('place_changed', function () {
          var place = submitAuto.getPlace();
          if (place && place.geometry && place.geometry.location) {
            setSubmitLocation(
              place.geometry.location.lat(),
              place.geometry.location.lng(),
              place.name || place.formatted_address,
              'Selected on Google Maps'
            );
          }
        });
      }
    }

    var trackCanvas = $('trackGoogleMapCanvas');
    var trackIframe = $('googleMapIframe');
    if (trackCanvas) {
      trackCanvas.classList.remove('hidden');
      if (trackIframe) trackIframe.classList.add('hidden');

      state.trackMap = new window.google.maps.Map(trackCanvas, {
        center: { lat: state.trackLat, lng: state.trackLng },
        zoom: 14,
        styles: GOV_MAP_STYLE,
        mapTypeControl: false
      });

      state.trackMarker = new window.google.maps.Marker({
        position: { lat: state.trackLat, lng: state.trackLng },
        map: state.trackMap,
        title: 'Selected Issue Location'
      });

      var trackSearchEl = $('trackGmapQuery');
      if (trackSearchEl && window.google.maps.places) {
        var trackAuto = new window.google.maps.places.Autocomplete(trackSearchEl);
        trackAuto.addListener('place_changed', function () {
          var place = trackAuto.getPlace();
          if (place && place.geometry && place.geometry.location) {
            focusTrackingLocation(
              place.geometry.location.lat(),
              place.geometry.location.lng(),
              place.name || place.formatted_address
            );
          }
        });
      }
    }
  }

  function maybeLoadGoogleMapsApi() {
    var apiKey = getApiKey();
    if (!apiKey || state.apiLoading || state.apiLoaded) return;
    state.apiLoading = true;
    window.__civicInitGoogleMaps = initGoogleMapsJsApi;
    var script = document.createElement('script');
    script.src =
      'https://maps.googleapis.com/maps/api/js?key=' +
      encodeURIComponent(apiKey) +
      '&libraries=places&callback=__civicInitGoogleMaps';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  function bindEvents() {
    var sGoogleBtn = $('submitModeGoogleBtn');
    var sGridBtn = $('submitModeGridBtn');
    if (sGoogleBtn) sGoogleBtn.addEventListener('click', function () { toggleSubmitMapMode('google'); });
    if (sGridBtn) sGridBtn.addEventListener('click', function () { toggleSubmitMapMode('grid'); });

    var gmapSearchBtn = $('gmapSearchBtn');
    var gmapSearchInput = $('gmapSearchInput');
    if (gmapSearchBtn && gmapSearchInput) {
      gmapSearchBtn.addEventListener('click', function () { searchSubmitQuery(gmapSearchInput.value); });
      gmapSearchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          searchSubmitQuery(gmapSearchInput.value);
        }
      });
    }

    var submitTypeEl = $('submitGmapType');
    if (submitTypeEl) {
      submitTypeEl.addEventListener('change', function () {
        state.submitMapType = submitTypeEl.value;
        updateSubmitView();
      });
    }

    var detectBtn = $('detectGpsBtn');
    if (detectBtn) {
      detectBtn.addEventListener('click', function () {
        var statusEl = $('gpsStatus');
        if (!navigator.geolocation) {
          setSubmitLocation(DEFAULT_LAT, DEFAULT_LNG, DEFAULT_LABEL, 'GPS unavailable — using city center');
          return;
        }
        if (statusEl) statusEl.textContent = 'Detecting GPS location...';
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            setSubmitLocation(
              pos.coords.latitude,
              pos.coords.longitude,
              'Your GPS',
              'GPS locked (±' + Math.round(pos.coords.accuracy) + 'm)'
            );
          },
          function () {
            setSubmitLocation(DEFAULT_LAT, DEFAULT_LNG, DEFAULT_LABEL, 'GPS denied — centered on city center');
          },
          { enableHighAccuracy: true, timeout: 8000 }
        );
      });
    }

    var cityGrid = $('submitCityMap');
    if (cityGrid) {
      cityGrid.addEventListener('click', function (e) {
        var rect = cityGrid.getBoundingClientRect();
        var xPct = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
        var yPct = Math.max(6, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100));
        var pin = $('submitMapPin');
        if (pin) {
          pin.style.left = xPct + '%';
          pin.style.top = yPct + '%';
          pin.classList.remove('hidden');
        }
        var lat = 19.12 - (yPct / 100) * 0.09;
        var lng = 72.82 + (xPct / 100) * 0.11;
        setSubmitLocation(lat, lng, 'Pinned Spot', 'Pinned on map');
      });
    }

    var tGoogleBtn = $('mapModeGoogleBtn');
    var tInteractiveBtn = $('mapModeInteractiveBtn');
    if (tGoogleBtn) tGoogleBtn.addEventListener('click', function () { toggleTrackingMapMode('google'); });
    if (tInteractiveBtn) tInteractiveBtn.addEventListener('click', function () { toggleTrackingMapMode('interactive'); });

    var trackSearchBtn = $('trackGmapSearchBtn');
    var trackSearchInput = $('trackGmapQuery');
    if (trackSearchBtn && trackSearchInput) {
      trackSearchBtn.addEventListener('click', function () { focusTrackingLocation(trackSearchInput.value); });
      trackSearchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          focusTrackingLocation(trackSearchInput.value);
        }
      });
    }

    var trackTypeEl = $('trackGmapType');
    if (trackTypeEl) {
      trackTypeEl.addEventListener('change', function () {
        state.trackMapType = trackTypeEl.value;
        updateTrackingView();
      });
    }

    var liveGpsBtn = $('liveGpsWatchBtn');
    if (liveGpsBtn) {
      liveGpsBtn.addEventListener('click', function () {
        if (!navigator.geolocation) {
          focusTrackingLocation(DEFAULT_LAT, DEFAULT_LNG, 'City Center');
          return;
        }
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            focusTrackingLocation(pos.coords.latitude, pos.coords.longitude, 'Your Live GPS');
          },
          function () {
            focusTrackingLocation(DEFAULT_LAT, DEFAULT_LNG, 'City Center');
          },
          { enableHighAccuracy: true, timeout: 8000 }
        );
      });
    }

    updateSubmitView();
    updateTrackingView();
    maybeLoadGoogleMapsApi();
  }

  window.CivicGoogleMaps = {
    setSubmitLocation: setSubmitLocation,
    focusTrackingLocation: focusTrackingLocation,
    setMapType: function (target, type) {
      if (target === 'submit') {
        state.submitMapType = type;
        updateSubmitView();
      } else {
        state.trackMapType = type;
        updateTrackingView();
      }
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindEvents);
  } else {
    bindEvents();
  }
})();
