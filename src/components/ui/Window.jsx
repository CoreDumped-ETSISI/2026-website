// Ventana tipo terminal: barra con ● ● ● y un título a la derecha.
// Estilos en src/styles/ui.css. Clases extra que se pueden combinar:
//   compact   -> estrecha (bloques sueltos)
//   media     -> proporción 5/4 (visual al lado de un texto)
//   glow      -> brillo verde suave de fondo
//   hoverable -> se levanta al pasar el ratón (o su .feature)
//
//   <Window title="colabora.sh" className="compact">...</Window>
function Window({ title, action, className = "", children, ...props }) {
    return (
        <div className={`window ${className}`.trim()} {...props}>
            <div
                className={`window-bar${action ? " window-bar--has-action" : ""}`}
                aria-hidden={action ? undefined : true}
            >
                <i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" />
                <span aria-hidden={action ? true : undefined}>{title}</span>
                {action}
            </div>
            {children}
        </div>
    );
}

export default Window;
