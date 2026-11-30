[中文](README.md) | [English](README.en.md)

# Chat Home — Personal AI Chat Frontend & Companion UI

A personal AI chat frontend starter and architecture handbook for building a chat space around your own Agent. Start with a runnable, dependency-free HTML/CSS/JavaScript template, then add the message and media features you need.

个人AI聊天前端 · AI陪伴聊天前端 · 聊天界面前端 · 个人AI前端 · AI陪伴

If this handbook or template helps you build your own chat page, please **[give the project a Star](https://github.com/birdisleeee/personal-ai-chat-home)**.

<img src="assets/chat-template.png" width="320" alt="Mobile chat UI template with fictional contacts and messages">

## Build a place for everyday conversations

A chat space involves more than a text box: replies need stable order, media needs clear states, and new messages should respect the reader's position. This project documents those decisions and provides small examples you can adapt to your own stack.

The focus is the chat itself. Journals, check-ins, interest gardens, shared reading and separate memory views live in the optional [DLC directory](dlc/README.md). The core examples run independently of DLC.

## What you can use

| Part | Available here |
| --- | --- |
| Runnable chat layout | Conversation list, groups, overlapping avatars, chat bubbles, composer, drawer, per-conversation drafts and local demo messages |
| Message examples | Immutable creation events, stable ordering, duplicate and conflict handling, and conversation isolation |
| Expression examples | Explicit ordered reply parts, mixed-media design, and a conservative plain-text splitting fallback |
| Chat tools | Remarks, groups, loaded-message search, selected text, image projections, and session-scoped context usage |
| Architecture guides | Voice messages, transcripts, stickers, private media, saved chat slips, appearance, scroll behavior and persistence |

The template is a working **local UI demo**. Authentication, durable delivery, persistent storage, live media services and Agent integration are work for your own application. The WebSocket chapter describes the boundary and does not include connection or framework-adapter instructions.

The detailed handbook is currently in Chinese. The JavaScript examples use neutral identifiers and can be adapted independently.

## Build with a coding Agent

The [build manual](BUILDING.md), [Agent implementation guide](AGENT_GUIDE.md), [contracts and replay cases](contracts/README.md) and [portable chat-home-builder skill](skills/chat-home-builder/SKILL.md) form one build kit. The skill bundles its reference material and creates a project without network access or external dependencies.

```sh
node skills/chat-home-builder/scripts/create-project.mjs ../my-chat-home
cd ../my-chat-home
node tools/check-reference.mjs
```

The starter runs the layout and reference logic. The Agent then implements durable input acceptance, history, ordered delivery and your selected media features in stages. [BUILD_STATUS.md](BUILD_STATUS.md) separates shipped examples from application services and real Agent integration that still need implementation.

## Try the template

```sh
git clone https://github.com/birdisleeee/personal-ai-chat-home.git
cd personal-ai-chat-home
node templates/chat-layout/serve.mjs
```

Open the localhost URL printed by the server. It chooses a free port and binds to `127.0.0.1`. Stop it with Ctrl+C. You can also open [index.html](templates/chat-layout/index.html) directly or copy its HTML, CSS and JavaScript into your project.

Read the [template guide](templates/chat-layout/README.md) for theme variables, view models and UI callbacks. Demo data lives in memory and resets on reload. The template loads no external scripts, fonts or images.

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
