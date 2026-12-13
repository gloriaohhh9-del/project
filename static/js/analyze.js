// Analyze page: uploads the track in the background and shows live progress
// instead of a frozen page. A recording is measured and listened to; sheet
// music is read and imagined. Without JS, the form still posts normally.
(function () {
  const form = document.getElementById("analyze-form");
  if (!form) return;

  const AUDIO_STAGES = ["upload", "measuring", "listening", "generating", "loading", "done"];
  const SHEET_STAGES = ["upload", "reading", "imagining", "generating", "loading", "done"];
  const STATUS_TEXT = {
    upload: "Uploading your music…",
    queued: "Getting ready…",
    measuring: "Measuring the audio…",
    listening: "ChatGPT is listening to your track…",
    reading: "Reading your sheet music…",
    imagining: "Imagining how it sounds…",
    generating: "Generating your artwork…",
    loading: "Loading the image…",
    done: "Completed",
  };
  const POLL_MS = 1000;

  const submitBtn = document.getElementById("analyze-submit");
  const panel = document.getElementById("progress-panel");
  const statusEl = document.getElementById("progress-status");
  const elapsedEl = document.getElementById("progress-elapsed");
  const uploadPercent = document.getElementById("upload-percent");
  const placeholder = document.getElementById("artwork-placeholder");
  const output = document.getElementById("analysis-output");
  const flashes = document.getElementById("flash-container");

  const outputHint = document.getElementById("output-hint");
  const choiceError = document.getElementById("music-choice-error");

  // The two ways to add music. Choosing one clears the other.
  const boxes = [
    { kind: "recording", input: "music_file", allowed: /\.(mp3|wav|mp4|mov|m4v|webm)$/i, wrong: "The audio or video box takes MP3, WAV, MP4, MOV or WebM files." },
    { kind: "sheet", input: "sheet_music", allowed: /\.(pdf|png|jpe?g|webp)$/i, wrong: "The sheet music box takes a PDF, or PNG, JPG or WebP photos." },
  ].map((box) => {
    const el = form.querySelector('.music-box[data-kind="' + box.kind + '"]');
    const hint = el.querySelector(".music-box-hint");
    return {
      ...box, el, hint,
      input: document.getElementById(box.input),
      clear: el.querySelector(".music-box-clear"),
      defaultHint: hint.textContent,
    };
  });
  const [recordingBox, sheetBox] = boxes;

  let timer = null;
  let stages = AUDIO_STAGES;

  function showChoiceError(message) {
    choiceError.textContent = message;
    choiceError.hidden = !message;
  }

  function refreshBox(box) {
    const files = [...box.input.files];
    box.el.classList.toggle("is-chosen", files.length > 0);
    box.clear.hidden = !files.length;
    box.hint.textContent = !files.length
      ? box.defaultHint
      : files.length === 1 ? files[0].name : files.length + " pages chosen";
  }

  const wantsVideo = () => form.elements.output.value === "video";

  function describeOutput() {
    outputHint.hidden = !wantsVideo();
    outputHint.textContent = sheetBox.input.files.length
      ? "Gemini Omni animates the finished artwork and adds music inspired by your score. Keep this tab open; it takes a few minutes."
      : "Gemini Omni animates the finished artwork to the liveliest 10 seconds of your song. Keep this tab open; it takes a few minutes.";
    submitBtn.textContent = wantsVideo() ? "Analyze & Create Video" : "Analyze & Create Image";
  }

  function clearBox(box) {
    box.input.value = "";
    refreshBox(box);
  }

  boxes.forEach((box) => {
    box.input.addEventListener("change", () => {
      const files = [...box.input.files];
      showChoiceError("");
      // Dropped files skip the file picker's type filter.
      if (files.some((file) => !box.allowed.test(file.name))) {
        box.input.value = "";
        showChoiceError(box.wrong);
      } else if (files.length) {
        boxes.forEach((other) => other !== box && clearBox(other));
      }
      refreshBox(box);
      describeOutput();
    });
    box.clear.addEventListener("click", () => {
      clearBox(box);
      describeOutput();
      box.input.focus();
    });
    ["dragenter", "dragover"].forEach((type) => box.input.addEventListener(type, () => box.el.classList.add("is-dragging")));
    ["dragleave", "drop"].forEach((type) => box.input.addEventListener(type, () => box.el.classList.remove("is-dragging")));
    refreshBox(box); // the browser may restore a choice after a reload
  });

  // "Write your own" mood: shows its text box, which must then be filled in.
  const customMood = document.getElementById("custom_mood");
  const syncMood = () => { customMood.required = form.elements.mood.value === "custom"; };
  form.querySelectorAll('input[name="mood"]').forEach((input) => input.addEventListener("change", syncMood));
  // Clicks only: arrow keys also select options, and shouldn't jump away.
  document.getElementById("mood-custom").addEventListener("click", (e) => e.detail && customMood.focus());
  // Spaces alone don't count as a mood.
  customMood.addEventListener("change", () => { customMood.value = customMood.value.trim(); });
  syncMood();

  form.querySelectorAll('input[name="output"]').forEach((input) => input.addEventListener("change", describeOutput));
  describeOutput();

  function queuedText(ahead) {
    // ahead: tracks in line before this one (the first is being measured).
    if (!ahead) return STATUS_TEXT.queued;
    return ahead === 1
      ? "Waiting in line: 1 track ahead of yours…"
      : "Waiting in line: " + ahead + " tracks ahead of yours…";
  }

  function setStage(stage, ahead) {
    // "queued" is the wait before the server starts measuring this track.
    const shown = stage === "queued" ? "measuring" : stage;
    const current = stages.indexOf(shown);
    panel.querySelectorAll(".progress-steps li").forEach((li) => {
      const i = stages.indexOf(li.dataset.stage);
      li.hidden = i < 0;
      li.classList.toggle("is-done", i < current || shown === "done");
      li.classList.toggle("is-active", i === current && shown !== "done");
    });
    statusEl.textContent = stage === "queued" ? queuedText(ahead) : STATUS_TEXT[stage] || stage;
    panel.classList.toggle("is-complete", stage === "done");
    placeholder.hidden = !(stage === "generating" || stage === "loading");
  }

  function startTimer() {
    const started = Date.now();
    elapsedEl.textContent = "0s";
    timer = setInterval(() => {
      elapsedEl.textContent = Math.round((Date.now() - started) / 1000) + "s";
    }, 1000);
  }

  function stopTimer() {
    clearInterval(timer);
    timer = null;
  }

  function fail(message) {
    stopTimer();
    panel.classList.add("is-error");
    panel.querySelectorAll(".progress-steps li.is-active").forEach((li) => {
      li.classList.remove("is-active");
      li.classList.add("is-failed");
    });
    statusEl.textContent = message;
    placeholder.hidden = true;
    submitBtn.disabled = false;
  }

  function upload(formData) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", form.dataset.startUrl);
      xhr.responseType = "json";
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          uploadPercent.textContent = Math.round((e.loaded / e.total) * 100) + "%";
        }
      };
      xhr.onload = () => {
        const body = xhr.response || {};
        if (xhr.status === 202 && body.job_id) resolve(body.job_id);
        else if (xhr.status === 413) reject(new Error("That's too large to upload. Keep recordings under 15 MB and sheet music under 12 MB."));
        else reject(new Error(body.error || "Upload failed (" + xhr.status + ")."));
      };
      xhr.onerror = () => reject(new Error("Upload failed — check your connection."));
      xhr.send(formData);
    });
  }

  async function poll(jobId) {
    const url = form.dataset.statusUrl.replace("JOB_ID", jobId);
    for (;;) {
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      const job = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(job.error || "Lost track of this job (" + res.status + "). Please try again.");
      if (job.stage === "error") throw new Error(job.error || "Something went wrong.");
      if (job.stage === "done") return;
      setStage(job.stage, job.ahead);
      await new Promise((r) => setTimeout(r, POLL_MS));
    }
  }

  async function showResult(jobId, video) {
    const url = form.dataset.resultUrl.replace("JOB_ID", jobId);
    const res = await fetch(url);
    if (!res.ok) throw new Error("Couldn't load the result (" + res.status + ").");
    const doc = new DOMParser().parseFromString(await res.text(), "text/html");

    setStage("loading");
    const img = doc.querySelector("#analysis-output .artwork-image");
    if (img) {
      // Preload so "Loading image" reflects the real download.
      await new Promise((resolve) => {
        const probe = new Image();
        probe.onload = probe.onerror = resolve;
        probe.src = img.getAttribute("src");
      });
    }

    output.innerHTML = doc.getElementById("analysis-output").innerHTML;
    flashes.innerHTML = doc.getElementById("flash-container").innerHTML;
    history.replaceState(null, "", url);
    if (window.AuraEditor) window.AuraEditor.init();
    if (window.AuraSave) window.AuraSave.init();
    if (window.AuraVideo) window.AuraVideo.init();

    stopTimer();
    setStage("done");
    submitBtn.disabled = false;
    const videoPanel = video && (document.getElementById("ai-video") || document.getElementById("artwork-video"));
    if (videoPanel && window.AuraVideo) {
      statusEl.textContent = "Artwork ready. Your video is being made below…";
      videoPanel.scrollIntoView({ behavior: "smooth", block: "start" });
      window.AuraVideo.start();
    } else {
      output.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const recording = recordingBox.input.files[0];
    if (!recording && !sheetBox.input.files.length) {
      showChoiceError("Add a recording or sheet music first.");
      recordingBox.input.focus();
      return;
    }
    showChoiceError("");

    const video = wantsVideo();
    if (video && window.AuraVideo) window.AuraVideo.prepare();
    stages = recording ? AUDIO_STAGES : SHEET_STAGES;
    submitBtn.disabled = true;
    output.innerHTML = "";
    flashes.innerHTML = "";
    uploadPercent.textContent = "";
    panel.hidden = false;
    panel.classList.remove("is-error", "is-complete");
    panel.querySelectorAll(".is-failed").forEach((li) => li.classList.remove("is-failed"));
    stopTimer();
    startTimer();
    setStage("upload");

    try {
      const data = new FormData(form);
      if (recording) {
        if (window.AuraAudio.isVideo(recording)) statusEl.textContent = "Getting the sound from your video…";
        const audio = await window.AuraAudio.forUpload(recording);
        data.set("music_file", audio, audio.name);
        setStage("upload");
      }
      const jobId = await upload(data);
      uploadPercent.textContent = "";
      setStage(stages === AUDIO_STAGES ? "queued" : "reading");
      await poll(jobId);
      await showResult(jobId, video);
    } catch (err) {
      fail(err.message);
    }
  });
})();
