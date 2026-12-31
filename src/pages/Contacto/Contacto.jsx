import { Suspense, lazy } from "react";
import {Container, SimpleGrid, Title} from "@mantine/core";
import "./Contacto.css";
import { msg, T, useT } from "../../i18n/lang";
import TerminalTypingTitle from "../../components/Animaciones/TerminalTypingTitle";
import Window from "../../components/ui/Window";
import UseSvg from './../../common/Svg/UseSvg';
import { DelayedBlock, MapSkeleton, getDevSlowDelay } from "../../common/Loading/Loading";

const ContactMap = lazy(() => {
    const delay = getDevSlowDelay("chunk");
    const importer = () => import("../../components/Map/MapaContacto");
    if (delay > 0) {
        return Promise.all([
            importer(),
            new Promise((resolve) => setTimeout(resolve, delay)),
        ]).then(([mod]) => mod);
    }
    return importer();
});

const SPRITE = "/svg/contacto.svg"; // en minúsculas: las URLs distinguen mayúsculas

const contacts = [
    {
        id: "correo",
        icon: "gmail",
        label: msg("Correo"),
        value: "coredumped@etsisi.upm.es",
        href: "mailto:coredumped@etsisi.upm.es",
        hint: msg("Empresas, patrocinios y colaboraciones"),
        copy: true,
    },
    {
        id: "instagram",
        icon: "instagram",
        label: "Instagram",
        value: "@coredumpedupm",
        href: "https://www.instagram.com/coredumpedupm/",
        hint: msg("Eventos, talleres y novedades"),
    },
    {
        id: "github",
        icon: "github",
        label: "GitHub",
        value: "CoreDumped-ETSISI",
        href: "https://github.com/CoreDumped-ETSISI",
        hint: msg("Nuestro código y proyectos"),
    },
    {
        id: "linkedin",
        icon: "linkedin",
        label: "LinkedIn",
        value: "CoreDumped",
        href: "https://www.linkedin.com/company/coredumped/",
        hint: msg("Perfil para empresas y profesionales"),
    },
    {
        id: "telegram",
        icon: "telegram",
        label: "Telegram",
        value: "CoreDumpedUPM",
        href: "https://t.me/CoreDumpedUPM/",
        hint: msg("Canal para compartir información sobre las actividades"),
    },
    {
        id: "discord",
        icon: "discord",
        label: "Discord",
        value: "Core Dumped",
        href: "https://discord.gg/ftxTSs4aD4",
        hint: msg("Comunidad, proyectos y charlas del día a día"),
    },
];

const ubicacion = [
    { tipo: "cmd", texto: "cat ubicacion.txt" },
    { tipo: "out", texto: "ETSISI · Campus Sur UPM" },
    { tipo: "out", texto: msg("Sala: 15043 (bajando las escaleras desde la Rotonda a mano izquierda)") },
];

function Contacto() {
    const t = useT();

    return (
        <section id="contacto-page">
            <Container size="lg" py="xl" pb={120}>
                <TerminalTypingTitle><T>Contacto</T></TerminalTypingTitle>

                <p className="lead intro">
                    <T>
                        ¿Quieres ponerte en contacto con nosotros?
                    </T>
                </p>

                <span className="eyebrow block"><Title order={2}><T>Escríbenos</T></Title></span>
                <ul className="card-grid">
                    {contacts.map(({ id, icon, label, value, href, hint, copy }) => {
                        const external = href.startsWith("http");
                        return (
                            <li key={id} className="info-card">
                                <span className="info-card-icon">
                                    <UseSvg icon={icon} pathSpray={SPRITE} />
                                </span>

                                <div className="info-card-body">
                                    <span className="info-card-label">{t(label)}</span>
                                    <a
                                        className="info-card-link"
                                        href={href}
                                        {...(external && { target: "_blank", rel: "noopener noreferrer" })}
                                    >
                                        {value}
                                    </a>
                                    <span className="info-card-hint">{t(hint)}</span>
                                </div>
                            </li>
                        );
                    })}
                </ul>

                <span className="eyebrow block"><Title order={2} ><T>Ven a vernos</T></Title></span>

                <p className="lead intro">
                    <T>
                        ¿Quieres pasarte a saludar? Encuéntranos aquí.
                    </T>
                </p>

                <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
                    <Window title="coredumped@etsisi" className="compact">
                        <ul className="terminal-log">
                            {ubicacion.map(({ tipo, texto }) => (
                                <li key={texto} className={`is-${tipo}`}>
                                    <span aria-hidden="true">{tipo === "cmd" ? "$" : " "}</span>
                                    {t(texto)}
                                </li>
                            ))}
                        </ul>
                    </Window>

                    <Suspense fallback={<DelayedBlock><MapSkeleton height={320} /></DelayedBlock>}>
                        <ContactMap
                            position={[40.390390, -3.628412]}
                            name="CoreDumped"
                            address={msg("ETSISI · Campus Sur UPM, sala 15043")}
                            height={320}
                        />
                    </Suspense>
                </SimpleGrid>

            </Container>
        </section>
    );
}

export default Contacto;
