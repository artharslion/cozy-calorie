var ICONS = require('./icon-data.js');

Component({
  properties: {
    name: { type: String, value: '' },
    size: { type: Number, value: 48 }
  },

  data: {
    iconSrc: ''
  },

  lifetimes: {
    attached: function() {
      this._updateIcon(this.properties.name);
    }
  },

  observers: {
    name: function(name) {
      this._updateIcon(name);
    }
  },

  methods: {
    _updateIcon: function(name) {
      if (name && ICONS[name]) {
        this.setData({
          iconSrc: 'data:image/svg+xml;base64,' + ICONS[name]
        });
      } else {
        this.setData({ iconSrc: '' });
      }
    }
  }
});
