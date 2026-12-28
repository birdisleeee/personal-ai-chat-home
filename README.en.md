[中文](README.md) | English

# Chat Home · Personal AI chat frontend and companion UI

Build a chat space for your own model or agent. The interface is in Chinese. No provider subscription or key is included.

[Android APK](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.6.0/Chat-Home.apk) · [Windows x64 portable](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.6.0/Chat-Home-Windows-x64.zip) · [Desktop client and server source](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.6.0/Chat-Home-frontend.zip) · [Standalone offline HTML](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.6.0/Chat-Home.html)

Install the APK on Android 10+ with an up-to-date WebView, or extract the Windows package and double-click `start.cmd`. For other desktops, run `node frontend/serve.mjs` with Node 22.13+ from the repository and open the printed loopback address.

Tap **设置** in the upper-right menu. Choose a Chat Completions compatible endpoint, a synchronous JSON webhook or Ollama. Enter the full request URL, model where applicable and optional bearer token. Save and reopen settings to test. Desktop also supports authenticated callbacks. Local demo replies are fixed. The HTML file works offline without a server.

Hold the voice button to record. Slide left to cancel or right to transcribe. Release to stage the clip or editable text, then tap ✓ to submit the turn. Audio stays local by default. On Android and the desktop service, open Settings → 语音转文字 to enter your own endpoint, optional model and Bearer token. It receives a multipart POST with file and optional model, and returns JSON with text or transcript. Only requested transcriptions upload audio. When you first configure a provider, uncheck the option for ordinary clips if you want uploads only on explicit transcription. Long-press a voice bubble to reveal its transcript, copy or select messages. The offline HTML works locally.

Chat history and drafts stay on the device. Search, bookmark, select, export a chat image, adjust bubble colors and wallpaper, or record local audio. Tap → to stage each bubble. With an empty input, tap ✓ to send one combined request. Tap a pending bubble to edit or remove it. Choose or paste up to five images per turn. Only attachments explicitly staged for the service are uploaded. File delivery, optional sticker descriptions and interjections require a compatible webhook or custom integration.

Create empty groups, restore contact names and search by date. Keep a selection as a searchable snapshot and return to its original messages. Use a shared theme with per-chat overrides and crop avatars or wallpaper. Replies support tables, quotes and code. New turns can wait in a queue while a reply is pending.

The optional interest garden outside the conversation list card stores notes locally. Daily exploration sends only the topic and a prompt. Desktop scheduling needs the local service running. Android background jobs can run late.

Read the [protocol guide](frontend/README.md), [Android build notes](android/README.md), [handbook](BUILDING.md), [agent instructions](AGENT_GUIDE.md) and [builder skill](skills/chat-home-builder/SKILL.md). These guides are in Chinese.

[MIT license](LICENSE). The bundled Node.js runtime has its own license.
