document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const dropArea = document.getElementById('drop-area');
    const fileInput = document.getElementById('file-input');
    const previewContainer = document.getElementById('preview-container');
    const imagePreview = document.getElementById('image-preview');
    const removeBtn = document.getElementById('remove-btn');
    const uploadContent = document.getElementById('upload-content');
    const analyzeBtn = document.getElementById('analyze-btn');
    const resultsCard = document.getElementById('results-card');

    // Result Text Elements
    const categoryBadge = document.getElementById('category-badge');
    const itemName = document.getElementById('item-name');
    const storageText = document.getElementById('storage-text');
    const freshnessText = document.getElementById('freshness-text');
    const tipText = document.getElementById('tip-text'); // Added tip-text element
    const btnText = document.querySelector('.btn-text');
    const spinner = document.querySelector('.spinner');
    const scanningText = document.querySelector('.scanning-text');

    // Error Toast Elements
    const errorToast = document.getElementById('error-toast');
    const errorMessage = document.getElementById('error-message');

    /* --- AI Buddy (Leafy) Logic --- */
    const buddy = document.getElementById('ai-buddy');
    const pupils = document.querySelectorAll('.pupil');

    window.addEventListener('mousemove', (e) => {
        const buddyRect = buddy.getBoundingClientRect();
        const buddyCenterX = buddyRect.left + buddyRect.width / 2;
        const buddyCenterY = buddyRect.top + buddyRect.height / 2;

        const angle = Math.atan2(e.clientY - buddyCenterY, e.clientX - buddyCenterX);
        const distance = Math.min(4, Math.hypot(e.clientX - buddyCenterX, e.clientY - buddyCenterY) / 50);

        const eyeX = Math.cos(angle) * distance;
        const eyeY = Math.sin(angle) * distance;

        buddy.style.setProperty('--eye-x', `${eyeX}px`);
        buddy.style.setProperty('--eye-y', `${eyeY}px`);
    });

    function setBuddyMood(mood, duration = 0) {
        buddy.classList.remove('mood-wow', 'mood-happy', 'mood-thinking');
        if (mood) buddy.classList.add(`mood-${mood}`);

        if (duration > 0) {
            setTimeout(() => buddy.classList.remove(`mood-${mood}`), duration);
        }
    }

    // Reaction Listeners
    document.querySelectorAll('.interactive-btn, .mode-btn, .interactive-card').forEach(el => {
        el.addEventListener('mouseenter', () => setBuddyMood('wow'));
        el.addEventListener('mouseleave', () => setBuddyMood(null));
        el.addEventListener('click', () => setBuddyMood('happy', 1000));
    });

    /* --- Model Setup --- */
    const URL = "./orgainc_grocery-image-model/";
    let model, maxPredictions;

    // Load the image model
    async function initModel() {
        if (model) return;
        const modelURL = URL + "model.json";
        const metadataURL = URL + "metadata.json";

        try {
            model = await tmImage.load(modelURL, metadataURL);
            maxPredictions = model.getTotalClasses();
            console.log("Model Loaded Successfully");
            warmUpModel();
        } catch (error) {
            console.error("Failed to load model:", error);
            showError("Could not load AI model. Please refresh.");
        }
    }

    async function warmUpModel() {
        const dummyCanvas = document.createElement('canvas');
        dummyCanvas.width = 224; dummyCanvas.height = 224;
        try {
            await model.predict(dummyCanvas);
            console.log("Model Warmed Up");
        } catch (e) {
            console.warn("Warp up failed", e);
        }
    }

    initModel();

    /* --- File Handling --- */

    function handleFile(file) {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            showError("Unsupported file type. Please use PNG or JPG.");
            return;
        }
        const reader = new FileReader();
        reader.onload = (e) => {
            imagePreview.src = e.target.result;
            showPreview();
        };
        reader.readAsDataURL(file);
    }

    function showPreview() {
        uploadContent.classList.add('hidden');
        previewContainer.classList.remove('hidden');
        analyzeBtn.disabled = false;
        resultsCard.classList.add('hidden');
    }

    function resetUpload() {
        fileInput.value = '';
        imagePreview.src = '';
        previewContainer.classList.add('hidden');
        uploadContent.classList.remove('hidden');
        analyzeBtn.disabled = true;
        resultsCard.classList.add('hidden');
    }

    function showError(msg) {
        if (!errorToast) { alert(msg); return; }
        errorMessage.textContent = msg;
        errorToast.classList.add('show');
        setTimeout(() => errorToast.classList.remove('show'), 3500);
    }

    /* --- Interactivity: 3D Tilt Effect --- */
    const interactiveCards = document.querySelectorAll('.interactive-card');

    interactiveCards.forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            const centerX = rect.width / 2;
            const centerY = rect.height / 2;

            const rotateX = (y - centerY) / 20;
            const rotateY = (centerX - x) / 20;

            card.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
        });

        card.addEventListener('mouseleave', () => {
            card.style.transform = `rotateX(0deg) rotateY(0deg)`;
        });
    });

    /* --- Interactivity: Magnetic Button --- */
    const magneticBtn = document.querySelector('.btn-analyze');

    document.addEventListener('mousemove', (e) => {
        if (magneticBtn.disabled) return;

        const rect = magneticBtn.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        const distanceX = e.clientX - centerX;
        const distanceY = e.clientY - centerY;
        const distance = Math.sqrt(distanceX * distanceX + distanceY * distanceY);

        if (distance < 100) {
            const pullX = distanceX / 8;
            const pullY = distanceY / 8;
            magneticBtn.style.transform = `translate(${pullX}px, ${pullY}px)`;
        } else {
            magneticBtn.style.transform = `translate(0, 0)`;
        }
    });

    /* --- Mode Switching & Camera --- */
    const modeSwitcher = document.getElementById('mode-switcher');
    const modeUpload = document.getElementById('mode-upload');
    const modeLive = document.getElementById('mode-live');
    const captureBox = document.getElementById('capture-box');
    const uploadView = document.getElementById('upload-view');
    const cameraView = document.getElementById('camera-view');
    const webcam = document.getElementById('webcam');

    let isLiveMode = false;
    let cameraStream = null;
    let predictionAnimationId = null;

    modeUpload.addEventListener('click', () => switchMode('upload'));
    modeLive.addEventListener('click', () => switchMode('live'));

    async function switchMode(mode) {
        if (mode === 'upload') {
            isLiveMode = false;
            modeSwitcher.classList.remove('is-live');
            captureBox.classList.remove('camera-active');

            modeUpload.classList.add('active');
            modeLive.classList.remove('active');

            uploadView.classList.remove('hidden');
            cameraView.classList.add('hidden');

            analyzeBtn.parentElement.classList.remove('hidden');
            stopCamera();
        } else {
            isLiveMode = true;
            modeSwitcher.classList.add('is-live');
            captureBox.classList.add('camera-active');

            modeLive.classList.add('active');
            modeUpload.classList.remove('active');

            cameraView.classList.remove('hidden');
            uploadView.classList.add('hidden');

            analyzeBtn.parentElement.classList.add('hidden');
            resultsCard.classList.add('hidden');
            await startCamera();
        }
    }

    async function startCamera() {
        if (!model) await initModel();

        try {
            cameraStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' },
                audio: false
            });
            webcam.srcObject = cameraStream;
            webcam.onloadedmetadata = () => {
                webcam.play();
                startLivePrediction();
            };
        } catch (err) {
            console.error("Camera access denied:", err);
            showError("Camera access denied. Please allow camera permissions.");
            switchMode('upload');
        }
    }

    function stopCamera() {
        if (cameraStream) {
            cameraStream.getTracks().forEach(track => track.stop());
            cameraStream = null;
        }
        if (predictionAnimationId) {
            cancelAnimationFrame(predictionAnimationId);
            predictionAnimationId = null;
        }
    }

    // Off-screen canvas for frame validation
    const validationCanvas = document.createElement('canvas');
    const validationCtx = validationCanvas.getContext('2d', { willReadFrequently: true });
    validationCanvas.width = 50;
    validationCanvas.height = 50;

    function checkFrameValidity(video) {
        if (!video.videoWidth) return false;

        validationCtx.drawImage(video, 0, 0, validationCanvas.width, validationCanvas.height);
        const imageData = validationCtx.getImageData(0, 0, validationCanvas.width, validationCanvas.height).data;

        let totalBrightness = 0;
        for (let i = 0; i < imageData.length; i += 4) {
            // Brightness = (R + G + B) / 3
            totalBrightness += (imageData[i] + imageData[i + 1] + imageData[i + 2]) / 3;
        }

        const avgBrightness = totalBrightness / (imageData.length / 4);
        return avgBrightness > 20; // Threshold: if avg brightness > 20, it's not "black"
    }

    async function startLivePrediction() {
        if (!isLiveMode) return;

        // Check if the current frame is valid (not black)
        if (!checkFrameValidity(webcam)) {
            resultsCard.classList.add('hidden');
            setBuddyMood(null);
            predictionAnimationId = requestAnimationFrame(startLivePrediction);
            return;
        }

        setBuddyMood('thinking');

        try {
            const prediction = await model.predict(webcam);

            let highestProb = 0;
            let bestClass = "";

            for (let i = 0; i < maxPredictions; i++) {
                if (prediction[i].probability > highestProb) {
                    highestProb = prediction[i].probability;
                    bestClass = prediction[i].className;
                }
            }

            // Update UI in real-time (but only display if confidence is decent)
            if (highestProb > 0.4) {
                displayResult(bestClass, highestProb, true);
                if (highestProb > 0.8) setBuddyMood('happy');
            }

        } catch (err) {
            console.error("Prediction error:", err);
            setBuddyMood(null);
        }

        predictionAnimationId = requestAnimationFrame(startLivePrediction);
    }

    /* --- Events --- */

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropArea.addEventListener(eventName, (e) => { e.preventDefault(); e.stopPropagation(); }, false);
    });

    ['dragenter', 'dragover'].forEach(name => {
        dropArea.addEventListener(name, () => dropArea.classList.add('drag-active'), false);
    });

    ['dragleave', 'drop'].forEach(name => {
        dropArea.addEventListener(name, () => dropArea.classList.remove('drag-active'), false);
    });

    dropArea.addEventListener('drop', (e) => {
        handleFile(e.dataTransfer.files[0]);
    });

    dropArea.addEventListener('click', (e) => {
        if (e.target !== removeBtn && e.target !== imagePreview) fileInput.click();
    });

    fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));

    removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        resetUpload();
    });

    /* --- Analysis & Success Effects --- */

    analyzeBtn.addEventListener('click', async () => {
        if (!model) await initModel();

        startScanningSequence();

        setTimeout(async () => {
            try {
                await predict();
            } catch (err) {
                console.error(err);
                showError("Analysis failed. Try again.");
            }
            stopScanningSequence();
        }, 1200);
    });

    let scanInterval;

    function startScanningSequence() {
        analyzeBtn.disabled = true;
        if (btnText) btnText.classList.add('hidden');
        if (spinner) spinner.classList.remove('hidden');
        if (scanningText) {
            scanningText.classList.remove('hidden');
            const texts = ["Scanning...", "Analyzing...", "Matching...", "Perfect!"];
            let i = 0;
            scanningText.textContent = texts[0];
            scanInterval = setInterval(() => {
                i = (i + 1) % texts.length;
                scanningText.textContent = texts[i];
            }, 300);
        }
        resultsCard.classList.add('hidden');
    }

    function stopScanningSequence() {
        if (scanInterval) clearInterval(scanInterval);
        analyzeBtn.disabled = false;
        if (btnText) {
            btnText.classList.remove('hidden');
            btnText.textContent = 'Analyze Item';
        }
        if (spinner) spinner.classList.add('hidden');
        if (scanningText) scanningText.classList.add('hidden');
    }

    async function predict() {
        if (!model) return;
        const prediction = await model.predict(imagePreview);

        let highestProb = 0;
        let bestClass = "";

        for (let i = 0; i < maxPredictions; i++) {
            if (prediction[i].probability > highestProb) {
                highestProb = prediction[i].probability;
                bestClass = prediction[i].className;
            }
        }

        displayResult(bestClass, highestProb);
    }

    function displayResult(className, probability, isLive = false) {
        const storageData = {
            "Fruits": {
                icon: "🍎",
                storage: "Store ripe organic fruits in the crisper drawer at 40°F. Keep ethylene-producers (apples, bananas) separate from others to prevent premature ripening.",
                freshness: "Organic berries mold quickly; don't wash until ready to eat. Most fruits last 3-7 days. Check daily as lack of wax coatings speeds up moisture loss.",
                tip: "To ripen hard fruit faster, place them in a brown paper bag at room temperature—this traps the natural ethylene gas!"
            },
            "Vegetable": {
                icon: "🥦",
                storage: "High-humidity crisper for leafy greens (wrap in damp cloth). Root vegetables (potatoes, onions) need a cool, dark, dry pantry away from light.",
                freshness: "Leafy greens last 3-5 days. Root veggies can stay firm for 2-4 weeks if kept dry. Organic greens wilt faster due to no synthetic preservatives.",
                tip: "Store asparagus and herbs like flower bouquets in a glass with an inch of water to keep them crisp for up to 2 weeks!"
            },
            "Meat": {
                icon: "🥩",
                storage: "Coldest part of the fridge (back of bottom shelf). Use a shallow tray to prevent drips. Keep in original leak-proof packaging until use.",
                freshness: "Raw organic meat lacks nitrates—cook within 1-2 days or freeze immediately. Cooked meat stays safe for 3-4 days in airtight glass.",
                tip: "Press meat flat before freezing in bags to speed up thawing and ensure even cooking later!"
            },
            "Fish": {
                icon: "🐟",
                storage: "Ideally on a bed of ice in the fridge. Double-wrap in parchment and then glass to seal in odors. Ultra-delicate structure requires minimal handling.",
                freshness: "Consume within 12-24 hours for peak quality. Organic fish is often 'fresh-frozen' at sea—once thawed, it should never be refrozen.",
                tip: "Pat fish dry with a paper towel before storing to remove surface moisture, which is where bacteria start to grow first!"
            },
            "Dairy": {
                icon: "🥛",
                storage: "Store on middle or bottom shelves. Never on the fridge door where temperature fluctuations are highest. Keep containers tightly sealed.",
                freshness: "Use within 5-7 days of opening. Organic milk is often ultra-pasteurized for safety but lacks chemical stabilizers found in conventional dairy.",
                tip: "Store cheese in parchment paper, not plastic wrap. It's a living product that needs to breathe to prevent 'sweating' and mold!"
            },
            "Canned Product": {
                icon: "🥫",
                storage: "Pantry storage at 50-70°F is ideal. Once opened, transfer contents to a clean, airtight glass container—never store in the original open tin.",
                freshness: "Unopened cans last 2-5 years. Once opened, treat like fresh food: consume within 3-4 days and keep refrigerated.",
                tip: "Always check for 'swollen' or dented cans. Swelling is a sign of botulism gas and means the food must be discarded immediately!"
            }
        };

        const CONFIDENCE_THRESHOLD = isLive ? 0.75 : 0.65; // Higher threshold for live to avoid flicker

        if (probability < CONFIDENCE_THRESHOLD) {
            if (isLive) {
                // In live mode, don't show "Uncertain" boxes, just wait for better confidence
                return;
            }
            resultsCard.classList.remove('low-confidence-box');
            itemName.textContent = "Uncertain Item";
            categoryBadge.textContent = "🔍 Low Confidence";
            storageText.textContent = "We couldn't confidently identify this. Please take a clear, distinct picture.";
            freshnessText.textContent = "Ensure the item is well-lit and centered.";
            tipText.textContent = "Try plain backgrounds for better detection!";
            resultsCard.classList.add('low-confidence-box');
        } else {
            const data = storageData[className] || {
                icon: "❓",
                storage: "General advice: Keep cool and dry in a well-ventilated area.",
                freshness: "Check for visual signs of spoilage or off-odors.",
                tip: "When in doubt, organic products are best stored in glass containers!"
            };

            resultsCard.classList.remove('low-confidence-box');
            itemName.textContent = className;
            categoryBadge.textContent = `${data.icon} ${(probability * 100).toFixed(0)}% Match`;
            storageText.textContent = data.storage;
            freshnessText.textContent = data.freshness;
            tipText.textContent = data.tip;
        }

        resultsCard.classList.remove('hidden');
        if (!isLive) {
            resultsCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }
});
