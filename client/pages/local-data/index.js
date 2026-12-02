import Head from 'next/head';
import { useState } from 'react';
import NavBar from '../../components/NavBar';

const keys = ['guest-room', 'theme', 'custom-colors', 'shovel:roomsettings', 'shovel:seentutorial'];

export default function LocalData() {
    const [message, setMessage] = useState('');

    function exportData() {
        const data = Object.fromEntries(keys.flatMap(key => {
            const value = localStorage.getItem(key);
            return value === null ? [] : [[key, value]];
        }));
        const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, data }, null, 2)], {
            type: 'application/json'
        }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'movel-browser-data.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    async function importData(event) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        try {
            const { version, data } = JSON.parse(await file.text());
            if (version !== 1 || !data || !Object.entries(data).every(([key, value]) =>
                keys.includes(key) && typeof value === 'string'
            )) throw new Error('Invalid backup');
            const guest = data['guest-room'] && JSON.parse(data['guest-room']);
            if (guest && (!guest.guest || !guest.users?.[1]?.goals || !guest.users?.[1]?.journal)) {
                throw new Error('Invalid guest room');
            }
            if (!window.confirm('Replace the browser settings and guest room included in this backup?')) return;
            for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
            window.location.assign('/');
        } catch {
            setMessage('Could not import this browser backup. Check the file and available browser storage.');
        }
    }

    return <>
        <Head><title>Movel · Browser data backup</title></Head>
        <NavBar />
        <main style={{ maxWidth: '40rem', margin: '3rem auto', padding: '0 1.25rem' }}>
            <h1>Browser data backup</h1>
            <p>Save or restore guest work and browser settings. Use Backup Database in the Mac launcher for rooms and work saved to your account.</p>
            <p><button type="button" onClick={exportData}>Export browser data</button></p>
            <label>Import browser data <input type="file" accept=".json,application/json" onChange={importData} /></label>
            {message && <p role="alert">{message}</p>}
        </main>
    </>;
}
