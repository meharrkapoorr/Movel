# Movel

Movel is a local macOS app for goals, tasks, journaling, and deep work. Created by Mehar Singh Kapoor. See [Attribution](./NOTICE.md) and [License](./LICENSE).

Contact [mehar.kapoorr@gmail.com](mailto:mehar.kapoorr@gmail.com).

## Install on a Mac

You'll need a Mac running macOS 15 or later and an internet connection for setup. You only need Terminal the first time. After that, open **Movel.app** like any other Mac app.

### 1. Download Movel

1. [Download the Movel ZIP](https://github.com/meharrkapoorr/Movel/archive/refs/heads/main.zip).
2. Open **Downloads** in Finder. Double-click **Movel-main.zip** if your browser hasn't already unpacked it.
3. Copy the **Movel-main** folder. In Finder, choose **Go → Home**, then paste the folder there. Keep this folder after installation because Movel.app uses it to run.

### 2. Install the Mac tools Movel needs

1. Press **Command–Space**, type **Terminal**, and press **Return**.
2. Copy this line into Terminal and press **Return**.

   ```sh
   xcode-select --install
   ```

   If a window appears, click **Install** and wait for it to finish. If Terminal says the tools are already installed, go to the next step. [Apple's guide to installing Command Line Tools](https://developer.apple.com/documentation/xcode/installing-the-command-line-tools)

3. Open the [official Homebrew installation page](https://brew.sh/). Copy its **Install Homebrew** command into Terminal and press **Return**. Follow the prompts, including any **Next steps** commands it shows at the end. If it asks for your Mac password, Terminal may show nothing while you type. If you already have Homebrew, skip this step.
4. Paste this line into Terminal and press **Return**. Wait for the normal Terminal prompt to return before continuing.

   ```sh
   brew install node@22 postgresql@16 redis
   ```

### 3. Create and open Movel.app

1. Paste this line into Terminal and press **Return**.

   ```sh
   cd "$HOME/Movel-main" && bash macos/install.sh
   ```

   When Terminal says **Installed …/Desktop/Movel.app**, you can close Terminal. If it says the folder can't be found, go to **Finder → Go → Home** and check that the folder is named **Movel-main**.
2. Double-click **Movel.app** on your Desktop. On the first launch, Movel downloads the remaining packages and prepares the app. Keep the launcher open and give it a few minutes. Your browser will open at [localhost:3000](http://localhost:3000) when it's ready.
3. Click **Rooms**, then **No account? Make one here.** to create a local account and save your work. You can also try **Guest mode**, which saves to the browser you're using. For everyday use, double-click **Movel.app** to start and press **Command–Q** in the launcher when you're done.

If a step fails, stop there and email the last few lines from Terminal or the launcher's **Show Logs** folder to [mehar.kapoorr@gmail.com](mailto:mehar.kapoorr@gmail.com).

## Features

- Create goals and features that automatically track dates for you.
- Write up daily status updates in a journal to keep your mind clear and jog down any important info.
- Collaborate with others in a room to keep each other on track.
- Maintain a daily streak of work to feel good about being consistent.
- Keep track of how many hours of ['deep work'](https://calnewport.com/deep-work-rules-for-focused-success-in-a-distracted-world/) you achieved on each day of the week.

## Screenshots

![screenshot](./screenshots/screenshot_1.png)
![Screenshot 2](./screenshots/screenshot_2.png)
![Screenshot 3](./screenshots/screenshot_3.png)
![Screenshot 4](./screenshots/screenshot_4.png)
![Screenshot 5](./screenshots/screenshot_5.png)
![Screenshot 6](./screenshots/screenshot_6.png)
![Screenshot 7](./screenshots/screenshot_7.png)
![Screenshot 8](./screenshots/screenshot_8.png)

... and 24 other themes!

### Data and backups

- Account data stays in the PostgreSQL database named `shovel`. The database's original name, session cookie name, and browser storage keys preserve existing local data.
- Guest work, the current theme, and timer settings belong to your browser profile on `http://localhost:3000`. Keep using that address and browser profile.
- In the launcher, choose **Backup Database** and save the `.dump` file somewhere safe. Choose **Restore Database** to replace the account data with one of your own backups. Movel stops the app during restore, saves the current database under `~/Library/Application Support/Movel/backups`, and uses a transaction so a failed restore does not partially overwrite the database.
- For guest work and browser preferences, use **Browser data backup** at the bottom of the homepage. Export a JSON file, then use **Import browser data** in the target browser. These settings and Redis data such as sessions and newsletter preferences are separate from database backups.
- When the launcher starts Redis itself, it keeps its data in `~/Library/Application Support/Movel/redis`. If PostgreSQL or Redis is already running, Movel reuses it and leaves it running on quit. Back up a separately managed Redis instance through its owner.

### Update or troubleshoot after installation

Quit Movel before updating the checkout. Keep its `.git` directory, local configuration, and storage in place. Open the launcher again to pick up the updated code. If you move the checkout or change the native launcher, rerun `./macos/install.sh`.

Use **Show Logs** in the launcher to open `~/Library/Application Support/Movel/logs`. Start with `launcher.log` for installation and startup failures, then check `api.log` or `web.log`. Ports 3000 and 5001 must be available. If the logs say PostgreSQL is not initialized, run `brew info postgresql@16` in Terminal and follow its setup instructions. Use the same Node 22 runtime from Homebrew if you run the API or Next.js directly for development.

Local accounts, room work, and goal archiving require no payment. Google sign-in requires your own OAuth configuration, including the matching client ID in `NEXT_PUBLIC_MOVEL_GOOGLE_CLIENT_ID` when building the client. Outbound email requires Gmail OAuth credentials. Notebook, flashcards, and quizzes are outside this repository. Retired newsletters and payment code remain available in Git history.

### Hosted deployments

Use a clean PostgreSQL database, a dedicated Redis instance, and the environment settings in [`.env.example`](./.env.example). Supply the actual values through your hosting provider's secret settings or export them in the service environment. Generate a session secret with `openssl rand -hex 32`. The database schema is created on API startup. Your local database and its backups are separate.

Install dependencies with `npm ci` in the root and in `client`. Build the frontend with `npm run build` from `client`, using `NEXT_PUBLIC_MOVEL_HOSTED=1`. Start the API with `node index.js` and the frontend with `npm run start -- -H 127.0.0.1 -p 3000` from `client`. A reverse proxy on the same host should terminate HTTPS, forward traffic to the frontend, and route `/socket` directly to the API on port 5001 with WebSocket support. Apply login rate limits at the proxy and test HTTPS cookies and room updates before exposing the instance publicly.

Shield: [![CC BY-NC-ND 4.0][cc-by-nc-nd-shield]][cc-by-nc-nd]

This work is licensed under a
[Creative Commons Attribution-NonCommercial-NoDerivs 4.0 International License][cc-by-nc-nd].

[![CC BY-NC-ND 4.0][cc-by-nc-nd-image]][cc-by-nc-nd]

[cc-by-nc-nd]: http://creativecommons.org/licenses/by-nc-nd/4.0/
[cc-by-nc-nd-image]: https://licensebuttons.net/l/by-nc-nd/4.0/88x31.png
[cc-by-nc-nd-shield]: https://img.shields.io/badge/License-CC%20BY--NC--ND%204.0-lightgrey.svg