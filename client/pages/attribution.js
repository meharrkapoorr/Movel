import Head from 'next/head';
import NavBar from '../components/NavBar';

export default function Attribution() {
    return <>
        <Head><title>Movel · Attribution</title></Head>
        <NavBar />
        <main style={{ maxWidth: '40rem', margin: '3rem auto', padding: '0 1.25rem' }}>
            <h1>Attribution</h1>
            <p>Movel is a modified edition of <a href="https://github.com/JamesAC42/shovel">Shovel</a>, originally developed by James Crovo and contributors.</p>
            <p>The original source and assets retain their <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/">CC BY-NC-ND 4.0</a> license.</p>
        </main>
    </>;
}
