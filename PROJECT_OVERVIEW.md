# BranchClick project overview

**0.1.0** · [Private repository](https://github.com/zhouqianqi835-droid/BranchClick) · Chromium Manifest V3 · Standalone extension · No build step

## Scope

BranchClick owns middle-click behavior for local HTML. TabGrove is a separate project that tracks and visualizes open tabs. Confirm which project the user wants to change before editing either in this conversation. Keep the guide, recording, other extensions and browser profiles out of this repository.

The motivating recording showed a working fragment anchor and two JavaScript buttons. The browser inspector showed a chapter chip near 1:08, a detail navigation button near 1:13, and a native anchor near 1:18. Reading the source established that the buttons call the guide's route handler. The class names describe this example only. BranchClick uses no hard-coded chapter routes or guide-specific selectors at runtime.

## Design

- [page.js](extension/page.js) captures modified pointer gestures on supported controls. It leaves native hyperlinks alone, filters common unsafe controls, and records the selected item's path from a stable ID or document root, tag, normalized label, class and role.
- [worker.js](extension/worker.js) queues a single-use request in session storage under a random ID. The record contains the source tab ID, source file URL and target description. The request is valid for 30 seconds. Claiming removes the request. Unclaimed expired requests are removed when another branch is prepared or session storage clears.
- The source activates a detached anchor to the same local file with a temporary fragment containing the request ID and original hash. This produces a browser navigation with a source tab. In testing, creating tabs through the extension API with an opener ID alone did not give TabGrove the expected relationships. The page-initiated link succeeded.
- In the child, the content script restores the original route at document start. It claims the request once and waits for load before matching the target. It briefly retries delayed rendering. It opens enclosing details elements and performs one DOM click. It prefixes the child title with the button label if the app does not change the title synchronously.
- The popup reports local file access and explains controls. No debugger, web host access, TabGrove messages, cloud service, or external script dependencies are required.

## Limits and safety

Only top-level local pages are supported. The initial route must reproduce the selected control. A temporary menu, canvas, iframe, closed shadow tree or custom pointer-only widget may need another strategy. Match failure leaves the original untouched and displays a note in the copy. A simulated click may be ignored by application code. The title alone cannot establish a successful navigation. Original and child can still share application storage. Never assume a button is safe purely from its label.

## Verification

Use Node with Playwright available to the test process. Set EDGE to the Edge executable path. Run `node tests/browser.cjs` for a disposable headless profile. For the optional guide regression, set GUIDE to the local guide path and GROVE to the TabGrove extension directory. The guide and video are not committed.

The suite checks middle-click on a nested label, Ctrl-click, Shift switching, mismatched controls, a view without a URL change, native anchors, form exclusions and ordinary clicks. The optional real-file tests check chapter 3, chapter 2, another chapter 3 route, chapter 24, and the native arguments link. They check the actual chapter header, one tab per gesture, source URL, scroll position, disclosure state and the TabGrove parent with five children. The browser's native context-menu selection and the user's everyday Edge profile require separate manual verification.
