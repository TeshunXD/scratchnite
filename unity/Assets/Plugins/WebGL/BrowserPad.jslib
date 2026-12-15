mergeInto(LibraryManager.library, {
  WebnitePadRead: function(index) {
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    var pad = null;
    for (var i=0; i<pads.length; i++) {
      if (pads[i] && pads[i].connected && pads[i].mapping === 'standard') { pad=pads[i]; break; }
    }
    if (!pad) return 0;
    if (index < 4) return pad.axes[index] || 0;
    var b=pad.buttons[index-4];
    return b ? b.value : 0;
  }
});
