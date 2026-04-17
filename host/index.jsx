// ExtendScript host: runs inside After Effects.
// Exposes exportActiveFrame(hintPath) — renders the current frame of the
// active comp through the Render Queue (PNG Sequence) and returns the
// actual filesystem path of the produced PNG.

// Configure the output module and return the file extension that will be
// produced on disk. Prefer PNG (direct), fall back to TIFF (converted on
// the client side via `sips`/PowerShell).
function _configureOutput(om) {
    var list = om.templates;

    // Prefer any template whose name contains "png".
    for (var i = 0; i < list.length; i++) {
        if (list[i].toLowerCase().indexOf("png") !== -1) {
            try { om.applyTemplate(list[i]); return ".png"; } catch (e) {}
        }
    }
    // Try setSettings with a PNG format name (AE 22.0+).
    var formatNames = ["PNG Sequence", "PNG", "PNG 序列"];
    for (var j = 0; j < formatNames.length; j++) {
        try {
            om.setSettings({ "Format": formatNames[j], "Channels": "RGB + Alpha" });
            return ".png";
        } catch (e) {}
    }
    // Fallback: TIFF Sequence with Alpha — universally available since CS6.
    var tiffCandidates = ["TIFF Sequence with Alpha", "TIFF Sequence"];
    for (var k = 0; k < tiffCandidates.length; k++) {
        for (var l = 0; l < list.length; l++) {
            if (list[l] === tiffCandidates[k]) {
                try { om.applyTemplate(tiffCandidates[k]); return ".tif"; } catch (e) {}
            }
        }
    }
    throw new Error("No usable output format. OM templates: [" + list.join(" | ") + "]");
}

function exportActiveFrame(hintPath) {
    try {
        var comp = app.project.activeItem;
        if (!(comp && comp instanceof CompItem)) {
            return "ERROR:No active composition. Open a comp in the Timeline panel.";
        }

        var frameTime = comp.time;
        var hintFile = new File(hintPath);
        var parent = hintFile.parent;
        if (!parent.exists) parent.create();

        // Unique temp subfolder so we can reliably locate the output file.
        var tempFolder = new Folder(parent.fsName + "/ae-export-" + (new Date().getTime()));
        if (!tempFolder.create()) {
            return "ERROR:Cannot create temp folder at " + tempFolder.fsName;
        }

        var rq = app.project.renderQueue;

        // Pause all currently-queued items so rq.render() only renders ours.
        var prevFlags = [];
        for (var i = 1; i <= rq.numItems; i++) {
            var it = rq.item(i);
            try {
                prevFlags.push({ item: it, render: it.render });
                it.render = false;
            } catch (e) {}
        }

        var rqItem = null;
        app.beginSuppressDialogs();
        try {
            rqItem = rq.items.add(comp);
            rqItem.timeSpanStart = frameTime;
            rqItem.timeSpanDuration = comp.frameDuration;
            rqItem.render = true;

            var om = rqItem.outputModule(1);
            var ext = _configureOutput(om);
            om.file = new File(tempFolder.fsName + "/frame_[#####]" + ext);

            rq.render();
        } finally {
            app.endSuppressDialogs(false);
            for (var k = 0; k < prevFlags.length; k++) {
                try { prevFlags[k].item.render = prevFlags[k].render; } catch (e) {}
            }
            if (rqItem) { try { rqItem.remove(); } catch (e) {} }
        }

        // AE may emit .tif or .tiff depending on the platform; accept both.
        var produced = tempFolder.getFiles(function (f) {
            var n = f.name.toLowerCase();
            return n.indexOf(".png") !== -1 || n.indexOf(".tif") !== -1;
        });
        if (produced.length === 0) {
            try { tempFolder.remove(); } catch (e) {}
            return "ERROR:Render produced no output file";
        }

        return produced[0].fsName;
    } catch (e) {
        return "ERROR:" + e.toString();
    }
}
