// study.js - all the new stuff for the sustained typing study
// 1. setup for participant id + condition, files name themselves
// 2. timed block (5 min by default), timer kicks off on the first keystroke and auto downloads when it's done
// 3. phrases get shuffled by participant id, ring and no ring get different halves so nothing repeats
// 4. the enter guard is over in main.js in the Next click handler

var blockRunning = false;
var blockStart = null;   // gets set once they start typing
var blockMs = 0;
var timerId = null;

// lock typing until someone hits Start block
$("#Transcribe").prop("disabled", true);
$("#Next").prop("disabled", true);
$("#Present").html("Enter a participant ID and condition, then press Start block");

// turns stuff like "P08" or "8" into a number for the shuffle seed
function seedFromId(id) {
    var digits = id.replace(/\D/g, "");
    if (digits) return parseInt(digits, 10);
    var sum = 0;
    for (var i = 0; i < id.length; i++) sum += id.charCodeAt(i);
    return sum;
}

// same id = same order every time. ring gets the first half, no ring gets the second half
function phrasesFor(id, condition) {
    // sort first so it doesn't matter if someone already hit the old shuffle button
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

    // wipe all the old TextTest++ stuff so every block starts fresh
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

    // hide the setup during the block so the phone screen isn't cluttered
    $("#StudySetup").hide();
    $("#Transcribe").prop("disabled", false).focus();
    $("#Next").prop("disabled", false);
});

// clock only starts once they actually start typing, not when you hit the button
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

    // tag each phrase with when it was typed so we can do first minute vs last minute later
    // whatever phrase they were in the middle of when time ran out just gets tossed
    var trials = AllJson.map(function (t) {
        t.Participant = id;
        t.Condition = condition;
        t.BlockMinutes = blockMs / 60000;
        t.StartSec = (t.Transcribe[0].TimeStamp - blockStart) / 1000;
        t.EndSec = (t.Transcribe[t.Transcribe.length - 1].TimeStamp - blockStart) / 1000;
        return t;
    });

    // keeping the same file formats as TextTest++ so our analysis scripts don't break
    var name = id + "_" + condition;
    download(name + ".json", JSON.stringify(trials, null, "\t"));
    download(name + ".csv", JsonToCSV(trials));
    CurrentJson = trials;  // so the old Download/Analyze buttons still work

    $("#Present").html("Time's up! " + trials.length + " phrases saved as " + name + ".json and .csv");
    $("#TimerNote").text("Block done. Change the condition and press Start block for the next one.");

    // TODO (feature 5): show the fatigue/comfort/grip ratings form here

    $("#StudySetup").show();
}
