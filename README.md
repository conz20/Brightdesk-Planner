# Brightdesk Planner

> **Portfolio contract:** This repository follows the [Brightdesk Portfolio Charter](https://github.com/conz20/Brightdesk-suite/blob/main/docs/architecture/BRIGHTDESK_PORTFOLIO_CHARTER.md) alongside its repository-specific requirements.


<p align="center"><img src="assets/branding/mark.svg" width="82" height="82" alt="Brightdesk brand mark"><br><strong>Brightdesk</strong></p>
<p align="center"><img src="assets/branding/icons/planner.svg" width="112" height="112" alt="Brightdesk Planner product icon"></p>
<p align="center"><sub>This original Brightdesk product icon is used by the standalone desktop application and its Windows, macOS and Linux installers. The application can be opened directly or launched from Brightdesk Office Suite.</sub></p>

<p align="center"><strong>Plan projects, organise tasks and track progress.</strong></p>

<p align="center"><a href="https://raw.githubusercontent.com/conz20/Brightdesk-Planner/main/assets/previews/planner.svg"><img src="assets/previews/planner.svg" width="100%" alt="Brightdesk Planner window with sample content"></a></p>

<p align="center"><sub>Select the picture to open it full size.</sub></p>

> **Drawn from the real product.** This is a vector drawing of the Brightdesk Planner window as it was on 21 December 2026, running from source on Linux with made-up sample content. It is not a verified screenshot of an installed copy.

## Desktop implementation

This repository contains the desktop source for Brightdesk Planner. Electron hosts the desktop interface, the product module is maintained in `src/planner-workspace.js`, and the professional visual system is loaded from `src/design-system.css`. The image above is a vector drawing of the real window.

- [Desktop interface](src/index.html)
- The ribbon always fits the window: when it is narrow, small buttons keep only their icons (their names stay as tips), then whole groups fold into one button that opens them.
- [Brightdesk Planner feature module](src/planner-workspace.js)
- [Brightdesk visual system](src/design-system.css)
- [Interface integration tests](tests/planner-ui-integration.test.js)
- [Shared Brightdesk Suite](https://github.com/conz20/Brightdesk-suite)

## Shared Brightdesk design standard

The product follows the [Brightdesk visual and interaction standard](https://github.com/conz20/Brightdesk-suite/blob/main/docs/BRIGHTDESK_VISUAL_STANDARD.md) for branding, icon usage, layout, responsive behaviour and accessibility.



### Live interaction motion

The shared motion stylesheet now animates the entry of the document and product workspaces, the Get apps and Languages views, and native disclosure-panel content. Product buttons use the shared timing and easing scale while preserving the existing horizontal navigation hover treatment. Update checks and downloads show a decorative loading spinner beside the live status text; presentation mode uses the shared open/close overlay and closes immediately when reduced motion is requested.

## Shared motion foundation

This product bundles the canonical Brightdesk motion stylesheet locally at `src/motion.css`, loaded after `src/design-system.css`. Existing product controls use the shared fast timing and standard easing tokens (120 ms); the shared scale also defines 180 ms and 260 ms transitions. Reusable surface, interactive-control, overlay, progress and loading-indicator primitives are available for product-owned components.

The stylesheet is packaged with the desktop product and does not load from GitHub or another network service at runtime. The `prefers-reduced-motion: reduce` setting disables the shared transitions and spinner animation. Motion does not replace keyboard focus, accessibility semantics or component-specific state handling.

## Languages

The Planner window, with its toolbar, menus, panes, pop-up windows and File area, can be shown in 60 languages. The nine kinds of English differ only in spelling. Arabic, Hebrew, Persian and Urdu are shown right to left.

| No. | Language | No. | Language | No. | Language |
| ---: | --- | ---: | --- | ---: | --- |
| 1 | English (Australia) | 21 | French (France): Français (France) | 41 | Persian: فارسی |
| 2 | English (United States) | 22 | German (Germany): Deutsch (Deutschland) | 42 | Polish: Polski |
| 3 | English (United Kingdom) | 23 | Greek: Ελληνικά | 43 | Portuguese (Brazil): Português (Brasil) |
| 4 | English (Canada) | 24 | Gujarati: ગુજરાતી | 44 | Punjabi: ਪੰਜਾਬੀ |
| 5 | English (New Zealand) | 25 | Hausa | 45 | Romanian: Română |
| 6 | English (Ireland) | 26 | Hebrew: עברית | 46 | Russian: Русский |
| 7 | English (South Africa) | 27 | Hindi: हिन्दी | 47 | Sinhala: සිංහල |
| 8 | English (India) | 28 | Hungarian: Magyar | 48 | Slovak: Slovenčina |
| 9 | English (Singapore) | 29 | Igbo: Asụsụ Igbo | 49 | Spanish (Spain): Español (España) |
| 10 | Amharic: አማርኛ | 30 | Indonesian: Bahasa Indonesia | 50 | Swahili: Kiswahili |
| 11 | Arabic: العربية | 31 | Italian: Italiano | 51 | Swedish: Svenska |
| 12 | Bengali: বাংলা | 32 | Japanese: 日本語 | 52 | Tamil: தமிழ் |
| 13 | Burmese: မြန်မာ | 33 | Kannada: ಕನ್ನಡ | 53 | Telugu: తెలుగు |
| 14 | Chinese (Simplified): 简体中文 | 34 | Khmer: ខ្មែរ | 54 | Thai: ไทย |
| 15 | Chinese (Traditional): 繁體中文 | 35 | Korean: 한국어 | 55 | Turkish: Türkçe |
| 16 | Czech: Čeština | 36 | Malay: Bahasa Melayu | 56 | Ukrainian: Українська |
| 17 | Danish: Dansk | 37 | Malayalam: മലയാളം | 57 | Urdu: اردو |
| 18 | Dutch: Nederlands | 38 | Marathi: मराठी | 58 | Vietnamese: Tiếng Việt |
| 19 | Filipino | 39 | Nepali: नेपाली | 59 | Yoruba: Yorùbá |
| 20 | Finnish: Suomi | 40 | Norwegian: Norsk bokmål | 60 | Zulu: isiZulu |

- **Follows this computer the first time it opens.** Planner reads the computer's own language and region (never the internet, an address or any online service) and sets four things: the menu language, the spelling language, the dictation language and a typing font for that language's writing system. Each can be changed under Help, Languages, and a choice the person makes is kept: detection never changes it again. **Use this computer's language** on the same page follows the computer once more. Somebody who already used Planner before keeps their settings.
- When the computer's language has no menus yet, the menus are in English and the language page says so. Spelling, dictation and the font are still set where this copy has them. Dictate in this product has offline speech files for 19 languages (English, Bahasa Indonesia, Bahasa Melayu, Deutsch, Español, Français, Italiano, Nederlands, Polski, Português, Svenska, Tiếng Việt, Türkçe, Русский, Українська, ไทย, 中文, 日本語, 한국어). For any other language, dictation types English and the language page says dictation in that language is not available offline yet.
- The typing font is chosen only from fonts already on this computer, such as Noto Sans Thai, Noto Sans Arabic or Noto Sans JP. A free font that needs a download is only suggested by name; it is downloaded from the Brightdesk-Fonts catalogue only if the person chooses it.
- `src/language-catalogue.json` lists 108 languages: the ones offered by [Microsoft 365 Apps](https://learn.microsoft.com/en-us/microsoft-365-apps/deploy/overview-deploying-languages-microsoft-365-apps) (all 95) and by [Google](https://support.google.com/accounts/answer/32047?hl=en) ([Docs](https://support.google.com/docs/answer/187189?hl=en)), plus Amharic, Burmese, Khmer and seven more kinds of English, which Brightdesk added, with the writing systems a font needs for each. Menus are shown in 65 of them so far (56 translated, such as Portuguese (Portugal) using the Brazilian wording, and 9 kinds of English); the other 43 show English menus until their translations are added. The catalogue marks each translated menu as machine-made and not yet checked by a native speaker. `src/language-detection.js` makes the choices and is tested in `tests/language-detection.test.js` and, in the real window, `tests/language-detection.e2e.test.js`.
- Plan names, buckets, tasks, labels and people stay as you typed them, even a plan called "Goals" or a bucket called "Schedule".
- The days at the top of the month in Schedule are shown in the language you chose.
- The Schedule and the printed calendar show their month in the chosen language, and subtasks, comments and tasks without a date are translated too.
- Command search finds a command by its name in the chosen language and by its English name. Keyboard shortcuts are the same in every language.
- When a file cannot be opened, a plain reason is shown in the chosen language, such as that the file is damaged or incomplete.
- **Not yet read by native speakers.** The translations were written by an AI assistant. Corrections are welcome.
- Messages are translated too: the notes at the bottom of the window, update messages and the questions and notes Planner shows in a small window, such as "Delete the goal Launch? Its tasks stay.". A name inside a message, such as a plan, a goal, a file or an error from the computer, stays as it was written.
- Hover tips are translated too, including the longer button tips and the tips inside pop-up windows. A keyboard shortcut in a tip stays as it is, such as (Ctrl+Shift+F).
- The start page is translated too: every template's name, group, description and list of what is inside. The words inside plans made from a template stay as they are.
- **Menus in every language:** the Share menu's save items and the short line under each template are translated too.
- **Template search in every language:** a template is found by the words shown in the chosen language, and by its English name.
- **Clearer wording:** the label Colour now names a colour to choose in the eight languages where it meant “in colour”, and the start page calls New by its own name in Greek, Tamil and Urdu.
- The Print page, the other File pages and the Fonts window are translated too. Names of fonts and of their styles stay as they are.
- **Still in English:** the buckets and tasks of the ready-made plans, and a few messages of the older shared screens.
- **Plan tools** opens its menu under the button again. It used to stop with an error and leave the menu unplaced (`tests/plan-tools-button.test.js`).
- In Arabic the window runs from right to left.
- The Home page, with its templates and the start-up setting in Options, is translated too.

The words are in `src/window-words/`, one file for each language, and `src/window-words.js` shows them. The tests fail when a word, or a blank such as `{count}`, is missing.

Brightdesk Planner is connected to [Brightdesk-Localization](https://github.com/conz20/Brightdesk-Localization), which holds the wording of every Brightdesk product. New words added here reach it each day by themselves. Corrections from translators come back with `npm run words:update`, which changes only `src/window-words/`; run `npm test` afterwards and open a pull request. This is a developer step: the installed product already contains its words and needs no internet for them.

## Fonts and text sizes

The Font and Font size boxes are drop-down lists you can scroll through or type in. Choose a font and size for each plan. They are saved with the plan and do not change its tasks.

- The list holds about 2,070 free fonts: Google Fonts, Microsoft's open fonts, and fonts from SIL Global, Noto and other publishers. Fonts already on the computer appear too, including Aptos and other Microsoft fonts. Brightdesk never copies or supplies Microsoft's proprietary fonts. When a file asks for Calibri, Cambria, Arial, Times New Roman, Courier New, Georgia or Aptos and the computer does not have it, a built-in free font is drawn instead and the file keeps the name.
- Type the name of a language, in English or as its speakers write it, to see the fonts that suit it. More than 120 languages are listed.
- 160 font families are built in and work offline straight away, with at least one for every language in the list. They include free fonts with the same letter widths as Calibri, Cambria, Arial, Times New Roman, Courier New and Georgia.
- A cloud with a down arrow marks a font that is online. Choose its name to use it straight away while connected; it takes a moment to load each time. Click the cloud to download it: the cloud goes, and the font then also works offline in every Brightdesk product.
- **More fonts…** opens a larger view to preview, compare and install fonts.
- Windows that ask for a name or an answer have their normal size and spacing again. The font window no longer changes them.

The shared code in `src/vendor/brightdesk-fonts` and `src/vendor/brightdesk-type-preview` is copied from those repositories. `src/vendor/fonts-vendored.json` records the exact versions. Change it there, not here.

## Cross-platform consistency

The Windows, macOS and Linux editions use the same approved Brightdesk interface and supported product scope. Shared layout, typography, spacing, component states and navigation follow the [Brightdesk visual and interaction standard](https://github.com/conz20/Brightdesk-suite/blob/main/docs/BRIGHTDESK_VISUAL_STANDARD.md). This product's original icon and approved accent remain the same on every operating system. Only operating-system integrations such as window controls, native file dialogs, keyboard conventions and package formats may adapt to platform conventions. The font tests run on Windows, macOS and Linux for every change to the source or tests (`.github/workflows/font-checks.yml`), and each pull request shows their results. When a document names a Windows or Office font the computer does not have, such as Verdana, Segoe UI, Consolas or Meiryo, a built-in free look-alike is drawn in its place and the document keeps the name. Segoe UI is drawn with Microsoft's own open-licence Selawik, which is built in. Inconsolata, Chakra Petch, Ubuntu Sans, Ubuntu Sans Mono and the Tibetan fonts Jomolhari and Uchen from Google Fonts can now be downloaded as well. Seven more Google Fonts families can be downloaded too: Cal Sans Text UI, Google Sans Gurage, Google Sans Khmer Loopless, Google Sans Lao Loopless, Google Sans Thai Loopless, Metropolitan Line and Sistype. When no font matches what you type in the font box, it says so straight under the box. The full font browser says so too. Typing a size that is not in the size list now says so too.

| Operating system | Configured package targets |
| --- | --- |
| Windows | x64 NSIS installer (.exe) |
| macOS | Universal disk image (.dmg), package installer (.pkg) and archive (.zip) |
| Linux | x64 AppImage (.AppImage) and Debian package (.deb) |

These are configured build targets, not confirmation that a package has passed its native build, installation, upgrade and removal checks. Each operating system must pass its own release verification before its download is described as available.

**Terms and first launch:** You agree to the Brightdesk Terms and Conditions once. On Windows and macOS the installer shows them, so the product opens straight away afterwards. On Linux `installer/install-linux.sh` shows them, so the product opens straight away afterwards too. A Linux package installed without that script shows them the first time the product opens. The installer check in `scripts/verify-installer.js` follows the same rule. Accept continues; declining or closing the window exits the product.

**Updates and removal:** The approved product version and feature scope must remain aligned across all operating systems. Update packages must come from the same tested release. Native installation and removal controls can differ by operating system, but the expected outcome is consistent: remove the product without silently deleting local project data. Do not claim update, upgrade or uninstall verification for an operating system until its native workflow has passed.

## Plan typography

Each plan can save its own font-family preference. Brightdesk-approved catalogue families are offered with the normal local fallback stack. Aptos is local-system only. Aptos, Aptos Display, Aptos Mono, Aptos Narrow and Aptos Serif are labelled as **system fonts, if installed**: Brightdesk does not copy, redistribute, embed or install those Microsoft font files. When a selected family is unavailable on the device, the local renderer falls back to Inter and the system sans-serif fallback.

The preference is saved with the local plan and does not alter task titles, descriptions, buckets, due dates or other plan data. A font is downloaded only when you choose one that is not on the computer yet.

## The Planner window

- Work in the Planner window: one command row, your plans at the side, a board with Add task in every bucket, a grid, and a side pane for all the details of a task. Drag tasks between buckets and tick them off.
- **Right-click a task card** for quick changes: Open, Mark as completed (or Mark as not started), Mark as in progress, High, Normal or Low priority (the current one is marked), Move to bucket… and Delete task. Delete task asks first, and keeps a task's subtasks, as the board's own Delete does.
- **Right-click a bucket heading** for Add task, Rename bucket… and Delete bucket. Deleting asks first and moves the bucket's tasks to another bucket; the last bucket of a plan cannot be deleted.
- Every part of a task can now be changed after it is made, not only its title. Plans can be saved as a CSV file.
- **Settings in one place**: **File, Options** shows every setting as groups of pages with a picture, and **Search settings** finds any of them by its name in your language or in English. Cmd+comma on a Mac and Ctrl+comma on Windows and Linux open it too.
- **Ribbon and toolbar**: under File, Options, **Ribbon** shows everything on the ribbon. An arrow opens each group, and every button has the same picture as on the ribbon. **Quick Access Toolbar** adds up to 12 buttons of the ribbon to the small ones in the title bar, and can move or remove them. The three dots in the title bar go straight there. The choices are kept on this computer.
- Turn AutoSave on or off at the top left. When it is off, changes wait for Save, the title bar shows "Not saved", and closing asks whether to save.
- Undo and Redo take back any change, one step at a time.
- Dictate in 19 languages into any text box, and choose the language in the dictation bar. Speech becomes text on this computer, with no internet, and no sound is kept. Accuracy differs between languages. If unclear sound makes the speech files repeat themselves, the repeat is typed once.
- Use File for New, Info, Save, Print, Share, Export and Options.
- Print from File or with Ctrl+P. Choose the printer, copies, pages, one or both sides, collating, direction, paper size, margins, pages per sheet and colour, with a preview of the real paper. Choose Save as PDF instead of a printer to keep a file.
- **Help with printing**, next to the Print button, explains the Print page and what to do when a printer is paused, offline or not taking jobs. It works offline and in every language of the window. A PDF that is saved from the Print page replaces an older one only when it is complete.
- **Print waits for your printer.** While the computer is still looking for its printers, the printer box shows … and Print waits, so a slow computer no longer offers Save as PDF first. The answer, such as Sent to the printer, stays on the page.
- **Print choices you can see.** Each choice on the Print page has a small picture of what it does, in light and dark mode. The printer shows whether it is ready, paused or offline, a small i opens the help, and − and + change the size of the preview.
- The Print page starts with the default printer of the computer and says when a printer is paused or offline. It leaves out colour or two-sided printing when the printer has said it cannot do them, takes margins of your own in centimetres, and opens the printer settings of the computer to add a printer. What comes out of the printer is the same paper as the preview.
- Print all tasks, a short list, the ticked tasks, a month calendar, or the details of each task. Tables and the calendar start sideways. The preview can also fit its width. A printer that refuses jobs is named, nothing is said to be sent to it, and a job for a paused or offline printer is said to wait. The state under the printer's name follows the printer after each job, and a printer that is gone says "Not found".
- **Keyboard shortcuts** to add and finish tasks, move them between buckets and change view, with the whole list under F1.
- **Letters for every ribbon button** on Windows and Linux: press Alt to see a letter over each tab, then press the letters shown to use a button without the mouse. Esc goes back a step and Alt puts them away.
- **More keyboard shortcuts**: Left and Right go between buckets, email the plan, F12 for Save as or export, Ctrl+W to close, and Alt+` to start dictation.
- Email your work as text, or save a PDF to attach. Planner opens your own email program; you choose who it goes to and press Send.
- Choose Light, Dark or Match my computer. The same design is used on Windows, macOS and Linux.
- Open Charts to see what is not started, in progress, late and completed for the whole plan, and for each bucket, priority and person.
- **Timeline**: every task with a date is a bar across the days, grouped by bucket, shown by days, weeks or months. Drag a bar to move the task, drag an end to make it longer or shorter, or use Left and Right, with Shift to change the end. The bar fills up as its checklist is ticked.
- **Start dates**, so a task can last several days. Moving it to another day in Schedule keeps its length.
- **Checklist, attachments and comments** in the details of every task, counted on its card. Attached files stay on this device and can be up to 25 MB each.
- **Labels**: twelve colours with names of your own for each plan. Search for them or filter by them.
- **Repeating tasks**: every day, weekday, week, month or year, or every few of them. Finishing one makes the next.
- **Tasks that wait for other tasks**: the timeline draws a line between them, and a task that would begin too early moves along by itself.
- **Milestones** are diamonds on the timeline. **Critical path** shows the tasks that cannot be late without moving the end of the plan, and how late the others can be.
- **Sprints**: a backlog and sprints beside each other, with the days left and what is done. Unfinished tasks can go to the next sprint in one click.
- **Fields of your own**: text, number, date, choice, or yes and no. They are in the details of every task, in Grid and in the CSV file.
- **Ready-made plans**: eight templates to start from, on the day you choose. Any plan can be kept as a template of your own.
- **Templates with real pictures**: 17 ready-made plans (among them a simple project, a product launch, an event, a software team, a new team member, moving house, work that comes back, and writing and posts) on the Home and New pages. Search or choose a group, look at a large picture, then press Create. The pictures are taken from Brightdesk Planner itself, in light and dark, so they show what opens. They come with the product and work offline. Some carry words or figures from ArtCraft's open-source DeckCraft, under the MIT licence; `THIRD_PARTY_NOTICES.md` has the credit.
- **Opens on Home, like Word**: the window starts on the Home page, with a blank file, the template pictures and recent work. Back or Esc goes straight to your work, and File > Options > Start up turns this off. The Save button on the Save as page looks the same before and after Print was opened. `tests/start-on-home.test.js` and `tests/save-button-look.test.js` cover it.
- **The empty file on top, with a real picture**: like Word, the empty file sits on its own "Start new" row above the templates on Home and New, as a large card with a picture of what opens, taken from the product itself in light and dark. `npm run templates:pictures blank` takes it again.
- **Light pictures, templates that follow your mode**: the template pictures you click on are always the light version, in light and dark mode alike. Once opened, a template follows your mode, so in dark mode it shows dark.
- **Your own templates**: import a template downloaded from Microsoft, Google, Canva or any other site (.xlsx, .xltx, .xlsm or .xltm). It is checked first: the file must really be what its name says, nothing inside may try to escape the file or swell to a huge size, and files holding programs are refused. Macros, ActiveX controls and objects from other programs are removed, and links that would fetch something are dropped. The computer's own virus scanner checks it too where one can be used (Microsoft Defender on Windows, ClamAV on Linux; macOS has none a program can call). A file that fails is moved to a quarantine folder and never opened. Imported templates appear under **Your templates** on the New page with a preview, open as new work and can be removed. They are kept in this product's user-data folder (`Templates/Imported`), apart from the built-in templates, so updates and reinstalling leave them in place, and they work offline. **Find templates online** opens template websites in your web browser; Brightdesk downloads nothing itself. Every installer build checks that an imported template is still there after installing again, after uninstalling and after installing fresh, on Windows, macOS and Linux. The reasons for refusing or changing a template are shown in every language Brightdesk speaks.
- **Subtasks**: tasks inside tasks, up to ten deep. Dates, progress and hours of the large task come from its subtasks. Grid folds them, and the timeline draws a bracket over them.
- **Effort and workload**: give tasks their hours, and People shows for each person and week how much work there is and how much fits. Too much is marked.
- **People** (Ctrl+7): the tasks of each person beside each other. Drag a task to give it to somebody else. People who share a task are written with a comma between them.
- **Goals** (Ctrl+8): say what the plan is for, link tasks to it and see how far each goal is.
- **Working days and holidays** (Ctrl+Shift+H): tasks that move by themselves skip days off and keep their number of working days. Holidays can come back every year.
- **Baselines** (Ctrl+Shift+L): keep the plan as it is now, and see later on the timeline and in a table what moved and by how many days.
- **Burndown** in Charts: what is left each day beside an even pace, for the whole plan or one sprint, in tasks or hours.
- **Change several tasks at once** (Ctrl+Shift+M): tick them in Grid, or hold Ctrl and click on the board. When one cannot change, none does.
- **Colour rules** (Ctrl+Shift+R): tasks get a colour by themselves, such as red when they are late or green when a field is above a number.
- **Portfolios** (Ctrl+Shift+P): several plans on one page, with their progress, dates, milestones and the workload of everyone together.
- **History** of every task: its last 30 changes, also when another task moved it, and you can go back to before any of them.
- **Microsoft Project files** (Ctrl+Shift+O): opens .mpp files of Project 2007 and newer, and XML files saved by Project. Tasks, outline, dates, progress, priority, notes, people, work and finish-to-start links come along. XML files also bring working days and holidays. Other kinds of links, costs and baselines are left out, and files with a password are not opened.
- Open Schedule to see tasks on a month calendar. Drag a task to another day to change its date, drag one in from Unscheduled tasks, or double-click a day to add a task.

The print preview uses PDF.js 6.5.438 from Mozilla (Apache License 2.0), kept in `src/frame/pdfjs/` with its licence. The Print page is the shared one of [Brightdesk-Printing](https://github.com/conz20/Brightdesk-Printing/blob/main/docs/print-page.md), copied into `src/vendor/brightdesk-printing/` and never edited here. On 22 December 2026 real jobs were printed through a Linux print queue and the finished pages were compared with the preview. It has not been tried on Windows or macOS or on a physical printer yet.

`src/frame/` holds the window shared by the Brightdesk products, and `src/planner-window.js` holds the parts that belong to Planner. Dictation uses `sherpa-onnx` 2.0.4 and the Moonshine Tiny English model, a Thai Zipformer model for Thai, and the multilingual Whisper base model for 17 other languages, which `scripts/prepare-speech-model.js` fetches and checks when Planner is packaged; Planner itself never downloads them. On the three real Thai recordings supplied with the Thai model, it got 14% of characters wrong and Whisper base got 78% wrong. That is a small test, and those recordings may favour the Thai model. Dictation has been checked on Linux only, with a recording played through a pretend microphone. Real microphones, Windows, macOS and Australian accents are still to be tested.

If Planner's own speech files cannot start, Brightdesk Voice takes over for English. It runs the Moonshine model in its own native host, which the installer carries in `native-host/dictation`, and hears the microphone itself, on this computer. `src/frame/speech-backup.js` decides when Voice may help: only for English, and not when the microphone is missing or not allowed. Copies without that folder, such as Intel Macs, keep Planner's own dictation only. Voice dictation was checked in Brightdesk Voice's own CI on Linux, Windows x64 and Apple Silicon macOS with synthetic speech; it has not been tried inside an installed Planner yet.

## Keyboard shortcuts

Press F1 (Fn+F1 on a Mac) to see this list while you work.

| What it does | Mac | Windows | Linux |
| --- | --- | --- | --- |
| **Tasks** |  |  |  |
| Add task | Cmd+N | Ctrl+N | Ctrl+N |
| Open the details of this task | Option+I | Alt+I | Alt+I |
| Mark as done or not done | Cmd+D | Ctrl+D | Ctrl+D |
| Move to the next bucket | Cmd+Right | Ctrl+Right | Ctrl+Right |
| Move to the bucket before | Cmd+Left | Ctrl+Left | Ctrl+Left |
| Next task | Down | Down | Down |
| Previous task | Up | Up | Up |
| First task in the next bucket | Right | Right | Right |
| First task in the bucket before | Left | Left | Left |
| **Plans** |  |  |  |
| New plan | Cmd+Shift+N | Ctrl+Shift+N | Ctrl+Shift+N |
| Add bucket | Cmd+Shift+B | Ctrl+Shift+B | Ctrl+Shift+B |
| Rename this plan | Fn+F2 | F2 | F2 |
| Fields of this plan | Cmd+Shift+F | Ctrl+Shift+F | Ctrl+Shift+F |
| Export | Cmd+Shift+X | Ctrl+Shift+X | Ctrl+Shift+X |
| Change the chosen tasks | Cmd+Shift+M | Ctrl+Shift+M | Ctrl+Shift+M |
| Delete the chosen tasks | Cmd+Fn+Delete | Ctrl+Delete | Ctrl+Delete |
| Working days and holidays | Cmd+Shift+H | Ctrl+Shift+H | Ctrl+Shift+H |
| Colour rules | Cmd+Shift+R | Ctrl+Shift+R | Ctrl+Shift+R |
| Baselines | Cmd+Shift+L | Ctrl+Shift+L | Ctrl+Shift+L |
| New portfolio | Cmd+Shift+P | Ctrl+Shift+P | Ctrl+Shift+P |
| Open a Microsoft Project file | Cmd+Shift+O | Ctrl+Shift+O | Ctrl+Shift+O |
| **View and find** |  |  |  |
| Board | Cmd+1 | Ctrl+1 | Ctrl+1 |
| Grid | Cmd+2 | Ctrl+2 | Ctrl+2 |
| Schedule | Cmd+3 | Ctrl+3 | Ctrl+3 |
| Charts | Cmd+4 | Ctrl+4 | Ctrl+4 |
| Timeline | Cmd+5 | Ctrl+5 | Ctrl+5 |
| Sprints | Cmd+6 | Ctrl+6 | Ctrl+6 |
| People and workload | Cmd+7 | Ctrl+7 | Ctrl+7 |
| Goals | Cmd+8 | Ctrl+8 | Ctrl+8 |
| Search this plan | Cmd+F | Ctrl+F | Ctrl+F |
| Email as text | Cmd+Shift+E | Ctrl+Shift+E | Ctrl+Shift+E |
| **Everywhere** |  |  |  |
| Save | Cmd+S | Ctrl+S | Ctrl+S |
| Open a file | Cmd+O | Ctrl+O | Ctrl+O |
| Print | Cmd+P | Ctrl+P | Ctrl+P |
| Options | Cmd+, | Ctrl+, | Ctrl+, |
| Undo | Cmd+Z | Ctrl+Z | Ctrl+Z |
| Redo | Cmd+Y | Ctrl+Y | Ctrl+Y |
| Cut | Cmd+X | Ctrl+X | Ctrl+X |
| Copy | Cmd+C | Ctrl+C | Ctrl+C |
| Paste | Cmd+V | Ctrl+V | Ctrl+V |
| Search for a command | Option+Q | Alt+Q | Alt+Q |
| Show or hide the ribbon | Cmd+Fn+F1 | Ctrl+F1 | Ctrl+F1 |
| Move to the next part of the window | Fn+F6 | F6 | F6 |
| Move to the previous part of the window | Shift+Fn+F6 | Shift+F6 | Shift+F6 |
| Save as, or export | Fn+F12 | F12 | F12 |
| Close the window | Cmd+W | Ctrl+W | Ctrl+W |
| Start or stop dictation | Option+\` | Alt+\` | Alt+\` |
| Show this list | Fn+F1 | F1 | F1 |
| Open File | No shortcut | Alt+F | Alt+F |

Some Linux desktops also keep a few Alt and Ctrl+Alt keys for themselves. You can change those in the settings of the desktop.

## Current first-use workflows

- Create and rename plans.
- Create, rename and delete buckets; retain tasks when a bucket is removed by moving them to a remaining bucket.
- Create, edit, move, filter and delete tasks.
- Track task descriptions, priority, progress, due date, assignee text and labels.
- Search and filter tasks by progress, priority and other supported task fields.
- Save plans locally on this device.
- Choose a font family for each plan and save the preference locally; it changes presentation only, not buckets or task data.

**Not included in this first version:** Connected user directories, automatic assignment, operating-system notifications, recurring reminders, cloud sync and shared plans.

## Implementation status

**Desktop source is committed to `main`.** This repository includes an Electron desktop shell, product modules, the shared visual system, Rust engine integration, build scripts and automated interface tests. The interface design image is not a screenshot from a running build. A platform desktop installer should only be described as ready after its build and verification checks pass.

## Design brief

See [docs/DESIGN_BRIEF.md](docs/DESIGN_BRIEF.md) for the screen designs, navigation and acceptance targets.

## Related project

[Brightdesk Office Suite](https://github.com/conz20/Brightdesk-suite)

## Documentation freshness

The root README is maintained alongside the product, not as an end-of-project task. Every pull request that changes application code, tests, UI, design assets, screenshots, icons, configuration, dependencies, packaging, or build/release workflows must also update this README in the same pull request. Keep feature status, screenshots and visual references, application icons, setup/build instructions, platform compatibility, and repository links aligned with the latest verified implementation. Describe planned or untested functionality as planned, never as completed. The **README freshness** GitHub Actions check requires a root `README.md` update whenever a pull request or direct push to `main` changes a non-Markdown file; a passing check confirms inclusion, while reviewers remain responsible for checking factual accuracy and current visuals. Dependabot pull requests that only change dependency and workflow files (`package.json`, `package-lock.json`, `Cargo.toml`, `Cargo.lock` and `.github/workflows`) are let through, because Dependabot cannot edit this README; anything else added to them still needs a README update.


## Customer network policy

Once installed, this product uses the internet for two things: to check for, download and install official Brightdesk updates, and to load or download a free font marked with a cloud and arrow when you choose it or open your own work that uses it. Fonts come from the publisher's public files, no account is needed, and nothing you write is sent. The product does not provide separate in-product installer downloads, customer accounts, passwords, profiles, subscriptions, cloud storage or online services. Normal product work remains local and available offline. Initial installer distribution takes place outside the running product. Spelling checks run locally. Already-installed, integrity-verified dictionaries remain available offline. Entries that are not included in this build are catalogue information only and cannot be downloaded in-product. Future dictionary pack discovery, download and updates must use verified official Brightdesk resources; automatic hybrid fallback and the complete pack catalogue are still pending for this product.

## GitHub-hosted CI

Pull-request product tests and README checks run on GitHub-hosted Ubuntu. The workflow uses the pinned Node.js 26.15.1 and Rust 1.101.0 toolchains, builds and tests the native engine, runs product tests and release preflight, and pins third-party Actions to immutable commit SHAs. No self-hosted runner, personal computer or paid overage is permitted.


## Installer and platform verification

The product build configuration defines desktop packages for all three supported operating systems:

- **Windows:** NSIS installer (.exe).
- **macOS:** DMG, PKG and ZIP packages.
- **Linux:** AppImage and Debian package (.deb).

The private installer smoke-test scripts are shared verification tooling. Their regression tests check that a test run uses product-specific names and unique temporary locations, refuses to overwrite an existing macOS installation or package receipt, and does not remove a pre-existing Linux package. These source and regression checks are not proof that a native installer has been executed on each operating system.

A platform is complete only after the matching current-version artifacts and SHA-256 records are verified, followed by actual install, first launch, upgrade, repair, uninstall and user-data-preservation checks on that platform. Wine compatibility checks must not be described as native Windows certification. No unverified platform is described as release-ready.


### Brightdesk Planner on a Mac

The Mac installers are offered to customers once Apple has approved them and one has opened with no warning on a real Mac. Nobody is asked to change a security setting. macOS asks once for the microphone the first time you dictate. The last screen of the Mac installer appears in the language your Mac uses; any language Brightdesk Planner does not offer shows English.

A check for updates sends nothing about you, your work or your computer: `tests/update-privacy.test.js` checks this.

## Shared offline JSON storage

This product bundles the Brightdesk Common-Libs JSON storage helper locally at `src/vendor/brightdesk-common-libs/json-storage.js`. Existing `brightdesk-docs-v3` and `brightdesk-app-setup-v1` storage keys are retained, and the older `brightdesk-docs-v2` key remains readable as a fallback without being deleted. Exact upstream source provenance is recorded in `src/vendor/brightdesk-common-libs/UPSTREAM.json`.

The helper loads from the installed product before `src/app.js`. It does not download from GitHub, a package registry or another network service at runtime. Normal local documents and settings continue to work offline.

## Application identity

The Electron main process validates the configured product ID against the shared ten-product catalogue exported by `src/desktop-downloads.js`. The startup import is covered by `tests/main-product-catalog.test.js`, which guards the approved product list so unsupported IDs cannot enter the product launch path.
This quality workflow does not use a private runner. GitHub-hosted Ubuntu is the only supported CI runner for this product's routine checks.


### App folder tests and build output

The app folder script and its tests copy the repository into ten folders. They leave out `rust/target` and the built `native/*.node`, which git never keeps. After `npm run rust:check` the Rust build folder is about 270 MB, and copying it ten times made the same tests run past the 15-minute CI limit in Brightdesk Sheets on 28 December 2026.

## Local image preview fallbacks

App Centre preview cards now use a shared Brightdesk placeholder when a local preview image cannot be loaded. The browser component, stylesheet and eight original SVG placeholder files are bundled locally under `src/vendor/brightdesk-design-system/`; they do not use a CDN, remote image service or runtime network request. The `UPSTREAM.json` file records the exact Design System source commit and file hashes. The fallback is for unavailable preview media and is not a verified product screenshot.

## Current desktop runtime

The desktop application uses Electron **45.8.3** (stable) and electron-builder **26.18.1**. Development and CI use Node.js **26.15.1 LTS**; repositories with the shared native engine also use Rust **1.101.0**. Electron bundles Node.js **24.24.0** internally, separate from the development runtime. Customers do not need Node.js or Rust installed to use the desktop application. Word import previews use Mammoth **1.13.1**. Word export uses the docx library **9.18.0**.

## Desktop installer workflow

The repository has a separate, owner-requested installer workflow for Brightdesk Planner. The normal product quality workflow remains responsible for pull-request and main-branch quality checks. The installer workflow starts only when the repository owner dispatches it from `main` with `build_installers=true`. The default is `false` and skips every job. It runs quality checks on GitHub-hosted Ubuntu before any explicitly requested Windows, macOS and Linux build.

The macOS installer is universal: it runs on Apple-chip and Intel Macs. After the installer matrix, a GitHub-hosted Intel Mac (`macos-15-intel`) takes the same macOS installer, checks that its Rust native engine loads there, and installs it, uses it without internet, installs it again and uninstalls it. Each installer also gets a SHA-256 checksum: it is written and checked on the machine that built it, checked again on the Intel Mac, and checked once more before an approved release, which then attaches only the installers and one `SHA256SUMS.txt` file.

A change merged into `main` never cancels an installer build started by hand: each kind of start (push, pull request, manual) waits in its own lane, and `tests/installer-build-lane.test.js` checks this.

Installer files are retained as GitHub Actions artifacts for review. They are not automatically published as customer downloads. Publishing is a separate owner-only action, restricted to an explicit approval from the `main` branch after all platform builds and verification checks pass.

See [the desktop installer guide](docs/DESKTOP-INSTALLERS.md) for product-specific build and verification commands. Build configuration does not prove that installers have already been built, installed, upgraded or removed successfully. The workflow does not request a self-hosted runner or personal computer.

The test job of `desktop-installers.yml` installs the locked dependencies with `npm ci` before its Rust checks and tests. Before 28 December 2026 it skipped that step, so its tests stopped at missing packages and no installer was built. `tests/workflow-dependency-install.test.js` now checks that every workflow job installs the dependencies before it runs the tests.


## Imported Microsoft source code

This repository preserves selected original source files from Microsoft's MIT-licensed Fluent UI Web Components library under `src/vendor/microsoft/fluentui-web-components/`. They are being held for engineering review and are not yet loaded by the Brightdesk runtime. Before use, the complete FAST and Fluent UI dependency set must be bundled locally, Brightdesk styling and accessibility reviewed, and product tests passed. See [the Microsoft source import map](docs/MICROSOFT_SOURCE_IMPORT_MAP.md).

Brightdesk is an independent product; these source imports do not imply Microsoft affiliation.


## Offline font families

Brightdesk Planner keeps eight of its offline font families in its own files: Inter, Roboto, Open Sans, IBM Plex Sans, Playfair Display, Carter One, Archivo and Geist Mono. Original font files and full OFL 1.1 notices are stored under `src/assets/fonts/` and `src/licenses/fonts/`. Shared `src/fonts.css` exposes local family variables and utility classes. Aptos is a local-system reference only; Brightdesk does not redistribute or bundle Aptos font files.

## Brightdesk Suite launch registration

The standalone installer uses the native identifiers expected by Brightdesk Suite: macOS bundle ID: `org.brightdesk.planner`, Windows Start Menu shortcut `Programs/Brightdesk/Brightdesk Planner.lnk`, and Linux desktop entry `org.brightdesk.planner.desktop`. Native installation and open/close verification is still required on each operating system; configuration alone does not prove an installed application is registered correctly.

## Installer build script

`scripts/build-app.js` starts electron-builder's own CLI with the running Node.js binary rather than `npx` through a shell, so installer builds on Windows also work from folders whose paths contain spaces or shell characters. `tests/build-app-invocation.test.js` covers this.

The installer builder uses `tar` 8.2.3, which fixes the high-severity `tar` notices of December 2026, including those published late in the month. `tar` is a build tool only and is not part of the installed app.

Saving and exporting never write into the old file. `src/safe-save.js` writes a complete new file beside it, flushes it to the disk and only then gives it the old file's name, so a save that stops half-way leaves the last saved file whole.

## Page start-up check

`tests/page-startup.test.js` loads every page script from `src/index.html` together, the way the window does, and fails if one script stops another from loading, if a script looks up an element the page lacks, or if the Forms workspace markup is left unclosed. The shared service scripts now keep their names out of the global scope, so the Forms, Planner, Database and Workspace modules all load.

### Spelling dictionaries and the network

On Windows and Linux, Electron's built-in spell checker used to download dictionaries from a Google server when the program opened. `src/spellcheck-network.js` stops that. English word lists (Australia, Canada, United Kingdom and United States) come with Brightdesk Planner in `src/spelling/` instead, and `src/bundled-spelling.js` puts them where the checker looks. Spelling follows the English of the computer. Windows uses its own list where it has one. macOS uses its own spell checker.

Wrong words are underlined in red while somebody types. A right click in a text box offers up to five corrections, with Cut, Copy and Paste (`src/spelling-menu.js`). There is no "add to dictionary" yet. There are also lists for French, German, Spanish, Italian, Russian, Turkish, Dutch, Swedish, Greek, Persian, Hebrew, Romanian, Danish, Czech, Indonesian, Korean, Norwegian, Polish, Brazilian Portuguese, Slovak, Ukrainian and Vietnamese. Windows checks other languages where it has them. Linux does not. `tests/spelling.e2e.test.js` checks this in the real program, with the offline checks.

The word lists are the files Electron publishes with version 45.8.3 (`src/spelling/files.json` has their SHA-256). The English ones are made from SCOWL. Their licences are beside them.

The lists for French, Italian, Russian, Dutch, Swedish, Persian and Romanian are also the files Electron publishes. Those for German, Spanish, Turkish, Greek, Hebrew and Danish are made from the makers' own files with Chromium's converter, and so are those for Czech, Indonesian, Korean, Norwegian, Polish, Brazilian Portuguese, Slovak, Ukrainian and Vietnamese, from the packages of Ubuntu 24.04. `src/spelling/more-languages.json` has their SHA-256 and licences, `README-more-languages.txt` has the notes of their makers, and the source files are in Brightdesk-Localization. `src/more-spelling.js` puts a list where the checker looks when its language is chosen.

Arabic, Filipino, Finnish, Hungarian, Malay and Urdu are checked by `src/own-spelling.js` on Windows and Linux, because the built-in checker has no good list for them. It runs Hunspell, the engine LibreOffice and Firefox use, in a thread of its own on this computer. `src/own-spelling/` has the engine, the lists and their licences, and each file's SHA-256 is checked before use. With these, 37 of the 60 languages have spelling.

### Saved work after a sudden stop

`src/storage-durability.js` writes saved work to disk every second. Before this, work shown as saved could be lost if the program was forced to stop within a few seconds. Changes from the last second or so can still be lost.

### Linux installer names

Linux builds are named `…-x86_64.AppImage` and `…-amd64.deb`. The installer check and the in-product download expected `x64`, which is never produced, so the check failed and the download address was wrong. Both now use the real names.

### A window that stops

If the Planner window stops working, `src/frame/window-recovery.js` says so and offers **Restart** and **Close**. Before this, the window stayed blank without a word. Restart opens the window again with the saved work. Changes that had not been saved, with AutoSave off, may be lost, and the message says so. After three stops within two minutes, it also says what else to try. The message is in the language chosen for the menus, and in English if those words cannot be read. Nothing is sent anywhere.

`tests/window-recovery.e2e.test.js` stops the real window by force and looks for the saved work afterwards. It runs with the offline acceptance tests.

When a save fails, closing the window says so and keeps it open until the work is saved or the person chooses otherwise. The question is in the language chosen for the menus.

Saved work that cannot be read is never written over. Brightdesk Planner keeps the damaged copy on this computer, starts without it, says so in the chosen language and offers to save the copy as a file. The next damaged copy takes its place.

### Language files after an update

The program used to refuse to start when the language file on the computer differed from its own, which every update with new wording would have caused. `src/language-pack-store.js` now replaces that file with the copy inside the program. A changed file is never used.

The English wording says "products" instead of "apps", like the other Brightdesk products. Translations have not changed.

### Building the Linux installer

The installer includes the Brightdesk Voice engine, which is compiled during the build. On Linux that needs the ALSA sound headers: `sudo apt-get install pkg-config libasound2-dev`. The installer workflows now install them first. They are needed only to build the installer, not to use it.

### Mac install window and Linux software centres

The `.dmg` opens a window in the colours of the Brightdesk Planner icon. `scripts/make-mac-window.js` draws only the background, from `installer/mac-window/layout.js`; the icon in the window is the product's own. The window still needs to be looked at on a real Mac.

`installer/linux/org.brightdesk.planner.metainfo.xml` is what Linux software centres show about Brightdesk Planner. The `.deb` puts it in place. Screenshots and the release date are added when the first version is published.

### Installer icon

The Windows, macOS and Linux installers use the icon files in `installer/icons/`, made from `assets/branding/icons/planner.svg`. Sizes up to 48 pixels use a simpler drawing, so the icon stays clear on a taskbar. The finished installers still need to be looked at on a real Windows, macOS and Linux computer. The small Brightdesk logo, `assets/branding/mark.svg`, matches the new Brightdesk Office Suite icon: the same four panels on a deep ink tile. The 16 and 32 pixel Mac icons are stored in macOS's classic colour and mask form, because macOS can misread PNG pictures at those sizes. `tests/installer-icon.test.js` checks this, and the daily Mac job asks macOS itself to open every size.

### Recent work

The Files page of the Brightdesk Suite lists what was worked on last. For that, `src/recent-work.js` keeps the title and the time of up to 20 changed pieces of work in the folder `Brightdesk Recent Work`, beside this program's own data folder. The work itself is not copied and nothing leaves the computer. Deleted work is taken off the list.

Opening the program while it is already open now shows the open window. Two copies at once could not both save their work.

### Views and font boxes in a narrow window

When the window is too narrow for one line, the views and the font boxes use more lines instead of going under the open task pane or off the edge. The views' own names are longer in many languages, so they can take two lines themselves. `tests/planner-heading-fits.test.js` checks this.

### Words in every language

The messages about saving, the keyboard shortcuts and dictation are shown in every menu language. They were written by an AI assistant and have not been checked by native speakers. `tests/shared-phrases.test.js` checks that no language lacks one.

### Readable text

The hint in an empty box can be read in light and dark mode (a contrast of at least 4.5 to 1). `tests/readable-text.test.js` checks this.

### Mac microphone permission

A signed Mac build blocks the microphone unless the installer declares it. `installer/entitlements.mac.plist` now does, so dictation and local voice conversion can ask for permission once the installers are signed. This has not been tested in a signed build, because signing credentials are not set up yet.

## Local voice conversion

Brightdesk Planner opens the shared Brightdesk Voice conversion manager from its own Electron shell. The manager imports compatible local VFRM model packages, records the user's licence and source-voice permission confirmations on this device, selects input/output devices, and starts or stops the native local conversion session. Dictation remains a separate speech-to-text feature.

The installer builds the pinned local RVC CPU host and matching oneDNN THREADPOOL runtime and packages them as native resources. No model weights or voice samples are bundled. Imported model assets have their own licences and consent requirements.

**Rollout status:** part of the current source, not yet in a released installer. Automated checks build the installers with the Voice engine inside on Windows x64, macOS universal and Linux x64. Converting a real voice with a licensed model, microphone and speakers has not been tested yet.

## Customer-controlled updates

Planner can check for official Brightdesk updates when an internet connection is available. A detected update is **not** downloaded or installed automatically. Choose **Download update** to start the download, then choose **Restart to install** when you are ready. Update checks and downloads are optional and do not gate normal local work in Planner.

## Local Rust engine

Search first runs in JavaScript. For very large plans (at least 100 tasks and 5 MiB of plain English text) the local Rust engine is used, and it looks through the same words. Both take about 3 milliseconds on the test data, so this is not a speed gain today. If the Rust engine cannot load, JavaScript does all the work and nothing is lost. Every installer build starts the packaged program and checks that Rust answers a search inside it, on Windows, macOS and Linux. Rust works only on this computer and has no network access.

## Offline acceptance

`tests/offline-acceptance.e2e.test.js` opens the real Planner three times with the network turned off, using a new, empty profile each time. `tests/offline/network-recorder.js` blocks every connection that the main process or any window tries to make, and records each attempt. Brightdesk Notes, Pages, Sheets, Decks, Database, Forms and Lists use the same recorder. The Planner-specific steps are in `tests/offline/product-steps.js`: making a plan, adding tasks through the New task form, and searching the board. The test checks that:

- the first-start agreement, a new plan, a new task and installing a bundled language pack all work without a connection;
- adding tasks still saves while an update check fails, and the check can be tried again without restarting;
- after closing and reopening, all the tasks are still there and search finds them;
- no request carries the plans, and nothing tries to reach anywhere except the official update locations. In the current run, Planner made no network attempts at all.

It needs a display, so `npm test` skips it. To run it on Windows or macOS, use `BRIGHTDESK_OFFLINE_E2E=1 npm run test:offline`. On Linux, put `xvfb-run -a` in front. To keep the evidence files, set `BRIGHTDESK_OFFLINE_REPORT` to a folder. `.github/workflows/offline-acceptance.yml` runs the test on Windows, macOS and Linux for every change to Planner, and keeps the evidence for 30 days.

The test runs Planner from its source code.

### Offline acceptance on the installed program

`scripts/verify-installed-acceptance.js` runs the cases of the Brightdesk offline-first test matrix on the program the installer puts in place. `scripts/verify-installer.js` calls it for every installed form (Windows installer, macOS disk image and package, Linux deb package and AppImage), and the installer workflow keeps a report of every case for 30 days (the `Brightdesk-planner-offline-evidence-<platform>` files of each run). The internet is replaced by a stand-in that refuses requests, or later lets a secure connection begin and hangs up, and keeps the first bytes of each request. Every plan, bucket, task, file name and folder carries a unique marker word. It checks:

- OF-003: a plan is made with the New plan window, a second bucket is added, and three tasks are added through the task pane with start and due dates, priorities and a person. Priority and progress are changed through the task pane, the progress list on a card and its check button. The priority and progress filters and search show the right tasks, and the grid, schedule, timeline and charts views draw them. Everything is still there after a sudden stop and a restart. Dictation: the bundled speech model starts, processes one second of generated sound and stops without any network request. It gives no words for that sound, as expected, so speech recognition itself is not verified (the test computers have no microphone);
- OF-004: a Microsoft Project XML file is opened through Plan tools and the product's own file field; its tasks, priority and link are kept and search finds them. Export makes the plan into CSV inside the window. "OF-004 export file" then presses Plan tools > Export in the installed program, answers the system's Save window inside the program's main process (reached with `--inspect`, nothing in Planner changed for the test) and reads the CSV file back from disk; if the main process cannot be reached, that case is recorded as **not run**. "OF-004 export PDF" does the same for File > Export > PDF document: it checks that the Save window offered the pdf file type and a `.pdf` name, and that the file on disk is a whole PDF with at least one page. "OF-004 Project .mpp file" opens a real `.mpp` file, written by `scripts/make-mpp.js` (the same builder `tests/planner-project-file.test.js` uses), through the same file field, and checks its outline, done state, priority, people, link and milestone, with nothing asked of the internet;
- OF-005: while Planner is closed, the local storage journal is cut in the middle of the record of the last change, as a write stopped part way through leaves it, and a language file is cut half way. Planner opens with every earlier plan, the cut change dropped and the language file put back whole; a new save then lasts another sudden stop;
- OF-007 and OF-008: an optional font download fails cleanly offline while a task is still added and saved. After reconnecting, nothing is repeated by itself and asking for new fonts works again without a restart. Automatic updates are not configured in these builds, so the update check answers without contacting anything; a real update feed failing is **not run**;
- OF-010: the marker words appear in no request, and only the Brightdesk-Fonts address is asked for, and only after fonts were asked for;
- OF-011: bundled fonts and language packs work offline, a plan font is chosen and kept, and a language that is not provided gives only its own message. A wrong word typed in a text box gets a correction from the right-click menu;
- OF-012: a plan in the shape the first Planner saved opens, shows on the board and schedule, takes a start date and keeps it through another restart. Planner has no separate migration step, so an interrupted migration is **not run**, and no earlier release exists to upgrade from.

`tests/installed-acceptance.test.js` proves the stand-in internet catches customer words in an address, a header or the start of a secure connection, and checks the journal cut, the earlier plan shape and the made-up Project file, and that the Save-window answer gives each download only the file chosen for it, cancels any other and notes how each ended. Planner offers no online language-resource download, so that part of OF-007 is not run. The offline-first status stays **In progress**.

The check ends the program at once, like a power cut, and waits until it has really ended. Windows can report an error when a part of the program has just closed by itself; that alone no longer fails the check. `tests/installed-check-clean-up.test.js` proves this, and that a program still running after 15 seconds does fail it.

## The former Suite

Brightdesk Planner is a product of its own. The former Suite's welcome page, product list and product centre have been removed. If saved settings cannot be read, Planner still opens. The hidden screens of the other nine products and the code behind them have been removed too. Work that an earlier version saved for them is kept on the computer as it was.

## While the window opens

Nothing is drawn until the Brightdesk Planner window has started. Before this, the page the window is built from showed for a moment each time the window opened.

## When the checks run

Every check runs on every change to Brightdesk Planner, on Windows, on macOS (Apple silicon and an Intel Mac) and on Linux: the tests, and the installers, which are built, installed and used offline, with their voice parts. The same checks also run once a day, early in the morning Sydney time, and in runs started by hand. A release builds and checks its own installers and their voice parts before anything is published. The owner asked for no check to be skipped, so a change can wait longer for GitHub's machines.

### Dependency security note

The build-time `js-yaml` dependency is locked to patched version `4.3.3` to address GHSA-2xrw-5p2q-h55j. Electron Builder remains pinned at `26.18.1`. This is a dependency and lockfile security update only; it does not change the product UI, customer data formats or application workflows.

## Ready to type in straight away

Brightdesk Planner shows your work before the computer has finished listing its fonts, which can take many seconds. What you type meanwhile stays when the fonts arrive. `tests/slow-start.e2e.test.js` covers it in the real product.

