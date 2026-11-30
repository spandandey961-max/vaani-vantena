import {mkdir, copyFile} from 'node:fs/promises';
const files = ['index.html','linear-intent.js','intent-engine.js','intent-model.js','places.js','task-replies.js','app.js','style.css','logo.png','venues.js','travel.mjs','transit-demo.js','catalog.js','maps-links.js','google-maps-view.js','speech-runtime.js','speech-language.js','studio.css','experience.css','speech-worker.js','audio-capture.js','voice-output.js','tts-worker.js','tts-engine.js','speech-numbers.js','voice.js','qr.js','sw.js'];
await mkdir('public', {recursive:true});
await Promise.all(files.map(file => copyFile(file, `public/${file}`)));

