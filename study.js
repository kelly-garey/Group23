// study.js - our additions for the sustained typing study
// 1. participant id + condition setup, files get named automatically
// 2. timed block (default 5 min), timer starts on first keystroke, auto downloads at the end
// 3. phrases shuffled by participant id, ring and no ring get different halves so nothing repeats
// 4. (enter guard lives in main.js inside the Next click handler)

var blockRunning = false;
var blockStart = null;   // set on the first keystroke
var blockMs = 0;
var timerId = null;
var lastName = "";      // file name + data from the last block, for the save buttons
var lastTrials = [];

// can't type until a block is set up
$("#Transcribe").prop("disabled", true);
$("#Next").prop("disabled", true);
$("#Present").html("Enter a participant ID and condition, then press Start block");

// turns "P08" or "8" into a number we can use as a shuffle seed
function seedFromId(id) {
    var digits = id.replace(/\D/g, "");
    if (digits) return parseInt(digits, 10);
    var sum = 0;
    for (var i = 0; i < id.length; i++) sum += id.charCodeAt(i);
    return sum;
}

// same id always gets the same order, ring gets the first half, no ring gets the second half
function phrasesFor(id, condition) {
    // sort first so it doesn't matter if someone hit the old shuffle button
    var list = Allphrases.map(function (p) { return p.trim(); })
                         .filter(function (p) { return p.length > 0; })
                         .sort();
    seedshuffle(list, seedFromId(id));
    var half = Math.floor(list.length / 2);
    return condition === "withring" ? list.slice(0, half) : list.slice(half);
}

$("#StartBlock").click(function () {
    var id = $("#ParticipantId").val().trim().toUpperCase();
    var condition = $("#Condition").val();
    var minutes = Number($("#BlockMinutes").val());
    if (!id) { alert("Enter a participant ID first"); return; }
    if (!(minutes > 0)) { alert("Block length has to be more than 0"); return; }
    if (Allphrases.length === 0) { alert("Phrases are still loading, try again in a second"); return; }

    // reset everything from TextTest++ so each block starts clean
    allphrases = phrasesFor(id, condition);
    phrasecount = 0;
    totalcount = 0;
    AllJson = [];
    ItemJson = { Transcribe: [], Action: [] };
    clearContent();
    PresentString = allphrases[0];
    $("#Present").html(PresentString);
    $("#phraseCount").html("Phrase Count ");

    blockMs = minutes * 60 * 1000;
    blockStart = null;
    blockRunning = true;
    showTime(blockMs);
    $("#Timer").show();
    $("#TimerNote").text("Timer starts when the participant starts typing");

    // hide the setup while the block runs so the phone screen isn't cluttered
    $("#StudySetup").hide();
    $("#SaveAgain").hide();
    $("#Transcribe").prop("disabled", false).focus();
    $("#Next").prop("disabled", false);
});

// start the clock on the first keystroke, not when the button is pressed
$("#Transcribe").on("input", function () {
    if (blockRunning && blockStart === null) {
        blockStart = Date.now();
        $("#TimerNote").text("");
        timerId = setInterval(tick, 250);
    }
});

function tick() {
    var left = blockMs - (Date.now() - blockStart);
    if (left <= 0) {
        endBlock();
    } else {
        showTime(left);
    }
}

function showTime(ms) {
    var s = Math.ceil(ms / 1000);
    var m = Math.floor(s / 60);
    s = s % 60;
    $("#TimerClock").text(m + ":" + (s < 10 ? "0" : "") + s);
}

function endBlock() {
    clearInterval(timerId);
    blockRunning = false;
    showTime(0);
    $("#Transcribe").prop("disabled", true);
    $("#Next").prop("disabled", true);
    $("#Redo").prop("disabled", true);

    var id = $("#ParticipantId").val().trim().toUpperCase();
    var condition = $("#Condition").val();

    // tag every trial so we can tell which minute it was typed in later
    // (the phrase they were in the middle of when time ran out doesn't count)
    var trials = AllJson.map(function (t) {
        t.Participant = id;
        t.Condition = condition;
        t.BlockMinutes = blockMs / 60000;
        t.StartSec = (t.Transcribe[0].TimeStamp - blockStart) / 1000;
        t.EndSec = (t.Transcribe[t.Transcribe.length - 1].TimeStamp - blockStart) / 1000;
        return t;
    });

    // same file formats as TextTest++ so our analysis scripts still work
    // json first since it's the one the analysis needs (has StartSec + the typed text)
    // iphone safari only lets one auto download through, so the csv goes a bit later
    // and there are save buttons as a backup
    lastName = id + "_" + condition;
    lastTrials = trials;
    saveJson();
    setTimeout(saveCsv, 1500);
    $("#SaveAgain").show();
    CurrentJson = trials;  // so the old Download/Analyze buttons still work too

    $("#Present").html("Time's up! " + trials.length + " phrases saved as " + lastName + ".json and .csv");
    $("#TimerNote").text("Block done. Change the condition and press Start block for the next one.");

    // TODO (feature 5): show the fatigue/comfort/grip ratings form here

    $("#StudySetup").show();
}

function saveJson() { download(lastName + ".json", JSON.stringify(lastTrials, null, "\t")); }
function saveCsv() { download(lastName + ".csv", JsonToCSV(lastTrials)); }

// backup buttons in case a download got blocked (tapping a button always works)
$("#SaveJson").click(saveJson);
$("#SaveCsv").click(saveCsv);
