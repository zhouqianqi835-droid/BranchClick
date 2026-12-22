# BranchClick

Middle-click a JavaScript navigation button in a trusted local HTML document to open its destination in a child tab. The original tab keeps its current scroll position, open sections and in-memory view. Standard links such as `<a href="#arguments">` retain normal browser behavior.

## Start in Edge

1. Open `edge://extensions`. Disable Open Anyway or MiddleClick+ if either is intercepting middle-clicks. Keep TabGrove enabled if you use it.
2. Enable Developer mode, choose **Load unpacked** and select the [extension](extension) directory. Keep that directory in place.
3. In BranchClick's **Details**, enable **Allow access to file URLs**. Refresh your local HTML tab.
4. Middle-click a chapter button. Check the new tab and your original scroll position. For a small demo, open [tests/fixture.html](tests/fixture.html) from disk, expand **Chapter buttons** and middle-click **Open chapter 3**.

| Gesture | Result |
| --- | --- |
| Middle-click or Ctrl + left-click | Open a background tab |
| Add Shift to either gesture | Switch to the child tab |
| Right-click a button | Choose **Open button in new tab with BranchClick** |
| Ordinary left-click | Leave the page in charge |

TabGrove is optional. Track the original file there first to see the child relationship. No integration patch or debugger permission is needed.

## Limits

A fresh copy must be able to reconstruct the button. BranchClick checks the target before activating it. A changed, missing or hidden target may leave the copy open with a message. Controls dependent on transient application state or trusted physical events can still fail. Use only for navigation in files you trust. A JavaScript handler can have side effects across tabs. Common form and destructive controls are skipped, but the extension cannot infer every action.

BranchClick runs only in top-level local file pages. It does not transmit your document to a server. See the [project overview](PROJECT_OVERVIEW.md) for design choices and testing.
