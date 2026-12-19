# RL Maze Explorer

A browser-based, human-controlled maze adventure inspired by Reinforcement Learning. Built with HTML5, CSS3, and vanilla JavaScript.

## Run locally
1. Download and extract `rl-maze-explorer.zip`.
2. Open `index.html` in a modern browser.
3. Press **Play Now**. Use arrow keys or WASD, or the on-screen controls on mobile.

No backend, package installation, API key, or account is required.

## Publish with GitHub Pages
1. Create a new public GitHub repository, for example `rl-maze-explorer`.
2. Upload `index.html`, `style.css`, and `script.js` to the repository root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch `main` and folder `/ (root)`, then click **Save**.
6. Wait for the deployment to finish. Your public link will look like:
   `https://YOUR-USERNAME.github.io/rl-maze-explorer/`

## Controls
- Move: Arrow keys or WASD
- Pause / resume: Pause button or Space
- Restart: Restart Level button
- Sound: speaker/music button in the header
- Mobile: directional touch buttons

## Gameplay
- Five increasingly large procedurally generated mazes.
- Each maze is generated as a connected perfect maze, so the exit is reachable.
- Collect energy orbs (+25), reach the portal (+100 plus remaining-time bonus).
- Each successful move costs 1 point; bumping into a wall costs 5 points and one life.
- Three lives per level, plus a countdown timer.
- Best score is stored in the browser's local storage.

## Reinforcement Learning mapping
- Agent: the human player
- Environment: the maze
- State: current row and column
- Actions: up, down, left, right
- Reward: orbs and goal give positive rewards; moves and wall bumps have costs
- Policy: the player's strategy for selecting actions

The game is an educational, human-played RL-inspired experience; it does not train an autonomous RL model.
