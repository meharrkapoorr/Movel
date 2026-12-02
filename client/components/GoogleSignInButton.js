import postFetch from '../lib/postFetch';
import { useContext, useEffect, useRef } from 'react';
import UserContext from '../contexts/UserContext';

export default function GoogleSignInButton() {
    const buttonRef = useRef(null);

    const {setUserInfo} = useContext(UserContext);

    const clientId = process.env.NEXT_PUBLIC_MOVEL_GOOGLE_CLIENT_ID;

    useEffect(() => {
        if (!clientId) return;
        const initializeGoogleSignIn = () => {
            if (typeof window !== 'undefined' && window.google && buttonRef.current) {
                google.accounts.id.initialize({
                    client_id: clientId,
                    callback: handleCredentialResponse
                });
                google.accounts.id.renderButton(
                    buttonRef.current,
                    { theme: "outline", size: "large" }
                );
                google.accounts.id.prompt();
            }
        };

        const handleCredentialResponse = async (response) => {
            
            const loginResponse = await postFetch("/api/googleLogin", {token: response.credential});
            if(loginResponse.success) {
                setUserInfo(loginResponse.user);
            }

        };

        // Check if the Google script is already loaded
        if (window.google) {
            initializeGoogleSignIn();
        } else {
            // If not, wait for it to load
            const script = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
            script?.addEventListener('load', initializeGoogleSignIn);
        }

        return () => {
            const script = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
            script?.removeEventListener('load', initializeGoogleSignIn);
        };
    }, [clientId, setUserInfo]);

    return clientId ? <div ref={buttonRef}></div> : null;
}