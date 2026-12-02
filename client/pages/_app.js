import '../styles/global.scss';
import {useState, useEffect} from 'react';
import ThemeContext from '../contexts/ThemeContext';
import UserContext from '../contexts/UserContext';
import ViewContext from '../contexts/ViewContext';
import Script from 'next/script'
import setSavedCustomThemeColors from '../utilities/setSavedCustomThemeColors';

export default function App({ Component, pageProps }) {

    const [theme, setTheme] = useState('default');
    const [userInfo, setUserInfo] = useState(null);
    const [view, setView] = useState({
        showBanner: false,
        showCustomThemePicker: false
    });
    const hosted = process.env.NEXT_PUBLIC_MOVEL_HOSTED === '1';

    useEffect(() => {

        const savedTheme = localStorage.getItem('theme');
        if (savedTheme) {
            setTheme(savedTheme);
            if(savedTheme === "custom") {
                setSavedCustomThemeColors();
            }
        } else {
            setTheme('default');
        }

    }, [theme])

    useEffect(() => {
        if (!hosted) return;
        const bannerTimer = localStorage.getItem('bannerTimer');
        if(!bannerTimer) {
            localStorage.setItem('bannerTimer', Date.now() + (1000 * 60 * 5));
        }

        const intervalId = setInterval(() => {
        
            const bannerTimer = localStorage.getItem('bannerTimer');
            if(bannerTimer) {
                const showTime = parseInt(bannerTimer);
                if (new Date().getTime() > showTime) {
                    setView(current => ({ ...current, showBanner: true }));
                    localStorage.setItem('bannerTimer', showTime + (1000 * 60 * 60 * 24 * 7));
                }
            }

        }, 1000 * 60);

        return () => {
            if(intervalId) {
                clearInterval(intervalId);
            }
        }

    }, []);

    return (
        <ThemeContext.Provider value={{theme, setTheme}}>
        <UserContext.Provider value={{userInfo, setUserInfo}}>
        <ViewContext.Provider value={{view, setView}}>
            <div className={`theme-parent theme-${theme}`}>
                {process.env.NEXT_PUBLIC_MOVEL_GOOGLE_CLIENT_ID && <Script
                    src="https://accounts.google.com/gsi/client"
                    strategy="afterInteractive"
                />}
                <Component {...pageProps} />
            </div>
        </ViewContext.Provider>
        </UserContext.Provider>
        </ThemeContext.Provider>
    )
}