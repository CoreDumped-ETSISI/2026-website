import { Button, Container, Stack } from "@mantine/core";
import TerminalTypingText from "../../components/Animaciones/TerminalTypingTitle";
import { useEffect, useRef, useState } from "react";
import { T } from "../../i18n/lang";
import { Link, useNavigate } from "react-router-dom";


function Home() {
    const [typingDone, setTypingDone] = useState(false);
    const [leaving, setLeaving] = useState(false);
    const timerRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => () => clearTimeout(timerRef.current), []);

    const handleConocenosClick = (event) => {
        if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }
        event.preventDefault();
        if (leaving) return;
        setLeaving(true);
        timerRef.current = setTimeout(() => {
            navigate("/conocenos");
        }, 260);
    };

    return (<div id="home-page" className={leaving ? "home-leaving" : undefined}>
        <Container size="lg" py="xl" mih="calc(100dvh - 70px)"
            style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                alignItems: "center",
                textAlign: "center",
            }}>
            <Stack gap="md" align="center">

                <TerminalTypingText
                    user="root"
                    host="coredumped"
                    speed={35}
                    onComplete={() => setTypingDone(true)}
                    typingDone={typingDone}
                >:~$ initializing system... access granted.</TerminalTypingText>
                <span />
            </Stack>
            <Stack gap="md" mt="md" align="center">
                <span />
                <Button
                    bg="var(--terminal-text)"
                    h="clamp(64px, 9vw, 110px)"
                    px="clamp(32px, 6vw, 80px)"
                    fz="clamp(1.4rem, 3.6vw, 2.8rem)"
                    radius="md"
                    component={Link}
                    to="/conocenos"
                    onClick={handleConocenosClick}
                    className={`fade-up ${typingDone ? "fade-up--visible" : ""}`}
                    aria-hidden={!typingDone}
                    tabIndex={typingDone ? 0 : -1}
                    color="red !important"
                > <T>Conócenos</T> </Button>

            </Stack>

            <style>{`
                    @keyframes blink {
                        0%, 49% { opacity: 1; }
                        50%, 100% { opacity: 0; }
                    }
                `}</style>
        </Container>
    </div>);
}

export default Home;