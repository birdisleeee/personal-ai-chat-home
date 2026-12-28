[中文](README.md) | [English](README.en.md)

# Chat Home · Personal AI Chat Frontend & Companion UI

**[Download one HTML file](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.3.0/Chat-Home.html)** · **[Download editable frontend ZIP](https://github.com/birdisleeee/personal-ai-chat-home/releases/download/v0.3.0/Chat-Home-frontend.zip)** · [Build manual](BUILDING.md) · [Agent guide](AGENT_GUIDE.md)

Open the HTML in a browser or unzip the frontend and open `index.html`. No package installation or build step. Try sending `分段` to see a local reply with two text bubbles and a sticker. Reload to check that your browser retains the conversation.

<img src="assets/chat-home.png" width="300" alt="Mobile Chat Home frontend showing an example conversation">

The [standalone frontend](frontend/README.md) saves conversations, drafts, groups, favorite messages and themes in this browser. Search and jump to a message, select and copy text, browse photos, add custom stickers or record and play audio. Recording needs a compatible browser and microphone permission. The default replies are scripted offline examples. Media stays local.

## Use your own text service

From the repository root with Node.js 22+, run `node frontend/serve.mjs` and open the printed loopback address. For a compatible non-streaming chat completions endpoint, set `CHAT_ENDPOINT` to its full URL, `CHAT_MODEL` to your model name and optionally `CHAT_KEY` in the server environment. Restart and reload. The server sends the last 20 text messages in the current conversation, including the new one. Keep credentials out of browser code. This server is for personal loopback use.

Alternatively, implement `window.ChatHomeConfig.reply` in [config.js](frontend/config.js) for your own app. The [frontend guide](frontend/README.md) includes callback examples. Local, model and custom modes have separate browser stores. Change the storage name when switching services within a mode. Browser data can be cleared and is not synced.

## Build with a coding Agent

```sh
node skills/chat-home-builder/scripts/create-project.mjs ../my-chat-home
cd ../my-chat-home
node frontend/check.mjs
node tools/check-reference.mjs
node frontend/serve.mjs
```

The [portable skill](skills/chat-home-builder/SKILL.md) bundles the frontend, [contracts](contracts/README.md), examples and Chinese handbook. See [scope](BUILD_STATUS.md) for the distinction between local features and server-side delivery, authentication, media services and Agent integration. The [minimal layout template](templates/chat-layout/README.md) is also available separately. It keeps messages in memory until reload. Optional [DLC](dlc/README.md) is independent of the chat frontend.

If you use this project, please [give it a Star on GitHub](https://github.com/birdisleeee/personal-ai-chat-home).

## Read the architecture handbook

Start with [the build sequence](docs/00-start.md), [the chat architecture](docs/01-architecture.md) and [the message model](docs/02-messages.md).

| Build next | Guide | Example |
| --- | --- | --- |
| Chat bubbles and mobile layout | [Bubbles](docs/03-bubbles.md) | [CSS](examples/chat.css) |
| Ordered and mixed-media replies | [Expression and segmentation](docs/04-expression.md) | [Plain-text fallback](examples/segments.mjs) |
| Recording, playback and transcripts | [Voice](docs/05-voice.md) | Code in the guide |
| Chat images and private assets | [Images and albums](docs/06-album.md) | [View projections](examples/views.mjs) |
| Long press, copy and multi-select | [Message actions](docs/07-selection.md) | [Selected text](examples/views.mjs) |
| Sticker catalogs and meaning | [Stickers](docs/08-stickers.md) | Code in the guide |
| Themes and reading position | [Appearance and scrolling](docs/09-appearance.md) | [Bottom following](examples/follow-bottom.mjs) |
| Groups, search, saved slips and context usage | [Chat tools](docs/10-chat-tools.md) | [Tool examples](examples/chat-tools.mjs) |
| Frontend and Agent responsibilities | [WebSocket boundary](docs/11-ws-boundary.md) | Conceptual boundary only |
| Saving, exporting and private data | [Storage](docs/12-storage.md) | SQL skeleton |
| Building with a coding Agent | [Implementation task templates](docs/13-build-with-agent.md) | Copyable task prompts |

Tool-readable entry points are listed in [llms.txt](llms.txt).

## Check the examples

Use a Node.js version that supports ES modules and `structuredClone`:

```sh
node examples/check.mjs
```

The checks cover ordering, replay, conflicts, conversation boundaries, text preservation, chat tools and a simulated scroll container. They do not establish live Agent, microphone, audio-provider or physical-device compatibility.

## Search terms

Personal AI chat frontend, AI companion frontend, AI companion UI, chat interface, chat UI template, Agent UI, conversational UI, vanilla JavaScript, HTML/CSS, WebSocket architecture, multimodal chat, semantic message segmentation, voice messages, stickers, private media, message selection and responsive design.

中文：个人AI聊天前端、AI陪伴聊天前端、聊天界面前端、个人AI前端、AI陪伴、AI伴侣聊天、聊天气泡、语音气泡、消息分段、多模态聊天。

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md). Code, templates and documentation are released under the [MIT License](LICENSE).

All included contacts, messages and resource identifiers are fictional. The repository contains no private chat history or personal media. Check redistribution rights before adding your own images, stickers, fonts or books.
