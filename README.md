# Movel

Movel is a local macOS app for goals, tasks, journaling, and deep work. Created by Mehar Singh Kapoor. See [Attribution](./NOTICE.md) and [License](./LICENSE).

Contact [mehar.kapoorr@gmail.com](mailto:mehar.kapoorr@gmail.com).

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

## Open Movel on Mac

Double-click **Movel.app** on the Desktop. The launcher opens [Movel in your browser](http://localhost:3000) when the frontend and API are ready. Quit Movel with **⌘Q** or close its launcher window to stop the services it started. Closing the browser tab alone leaves the launcher running.

The launcher uses Node 22, PostgreSQL 16, and Redis from Homebrew. On this Mac they're already installed. On a new Mac, install [Homebrew](https://brew.sh/) and the Xcode command-line tools, then run these commands once from the checkout:

```sh
brew install node@22 postgresql@16 redis
./macos/install.sh
```

First launch installs the locked JavaScript dependencies and builds the client, so it needs an internet connection and may take a few minutes. Later launches reuse that build until the client changes. The launcher creates missing local configuration using the current Mac account. It reads your existing credentials if the files already exist. If this is a fresh PostgreSQL installation and Homebrew has not initialized the cluster, follow the initialization instructions in `brew info postgresql@16`.

### Data and backups

- Account data stays in the PostgreSQL database named `shovel`. The database's original name, session cookie name, and browser storage keys preserve existing local data.
- Guest work, the current theme, and timer settings belong to your browser profile on `http://localhost:3000`. Keep using that address and browser profile.
- In the launcher, choose **Backup Database** and save the `.dump` file somewhere safe. Choose **Restore Database** to replace the account data with one of your own backups. Movel stops the app during restore, saves the current database under `~/Library/Application Support/Movel/backups`, and uses a transaction so a failed restore does not partially overwrite the database.
- For guest work and browser preferences, use **Browser data backup** at the bottom of the homepage. Export a JSON file, then use **Import browser data** in the target browser. These settings and Redis data such as sessions and newsletter preferences are separate from database backups.
- When the launcher starts Redis itself, it keeps its data in `~/Library/Application Support/Movel/redis`. If PostgreSQL or Redis is already running, Movel reuses it and leaves it running on quit. Back up a separately managed Redis instance through its owner.

### Update or troubleshoot

Quit Movel before updating the checkout. Keep its `.git` directory, local configuration, and storage in place. Open the launcher again to pick up the updated code. If you move the checkout or change the native launcher, rerun `./macos/install.sh`.

Use **Show Logs** in the launcher to open `~/Library/Application Support/Movel/logs`. Start with `launcher.log` for installation and startup failures, then check `api.log` or `web.log`. Ports 3000 and 5001 must be available. Use the same Node 22 runtime from Homebrew if you run the API or Next.js directly for development.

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