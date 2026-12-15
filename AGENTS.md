# Instrucciones para agentes - Frontend

## Alcance y estructura

Este directorio contiene la interfaz del QA Automation Hub, implementada con React 18, JavaScript/JSX y Vite. Mantén los cambios del frontend aquí y sigue la organización actual:

- `src/App.jsx`: rutas, proveedores de contexto y composición principal.
- `src/pages/`: páginas asociadas a rutas.
- `src/components/`: componentes reutilizables de interfaz.
- `src/context/`: estado compartido de autenticación y notificaciones.
- `src/api/client.js`: cliente HTTP centralizado.
- `src/styles/`: hojas CSS de páginas, componentes y tema.
- `public/`: recursos estáticos servidos directamente.

## Comandos

Ejecuta desde `frontEnd/`:

- `npm run dev`: inicia el servidor de desarrollo de Vite.
- `npm run build`: genera la compilación de producción.
- `npm run preview`: sirve localmente la compilación.

No hay scripts de pruebas ni lint configurados en este `package.json`; no afirmes que una suite pasó si no existe o no se ejecutó. Para validar cambios de frontend, usa `npm run build` cuando sea pertinente.

## Convenciones de implementación

- Usa componentes funcionales, hooks de React y JSX. Conserva el estilo local del archivo que modificas.
- Coloca las pantallas en `src/pages/`, extrae piezas reutilizables a `src/components/` y mantén el estado transversal en los contextos existentes.
- Define y actualiza las rutas en `src/App.jsx`; utiliza `ProtectedRoute` para rutas autenticadas y conserva la ruta de cambio obligatorio de contraseña.
- Usa `src/api/client.js` para las llamadas al backend, en vez de crear clientes `fetch` paralelos. El cliente agrega el token Bearer, centraliza errores y maneja sesiones expiradas.
- Obtén el estado de sesión mediante `useAuth()` y las notificaciones mediante `useToast()` cuando se necesiten. No dupliques su estado en componentes sin una razón clara.
- Mantén los estilos en `src/styles/` y sigue el tema y los patrones CSS existentes. Conserva el comportamiento adaptable y la coherencia visual con los componentes vecinos.
- Maneja estados de carga, errores y resultados vacíos en las operaciones asíncronas. Presenta errores usando los mecanismos de notificación existentes en vez de silenciarlos.

## API, sesión y permisos

- La base de API se configura con `VITE_API_URL`; si no se define, el cliente usa `/api`. No fijes URLs locales en páginas o componentes.
- La sesión se guarda actualmente bajo `qa-hub-auth` en `localStorage`. Conserva la integración con `AuthContext` y el flujo de cierre de sesión/cambio de contraseña.
- `ProtectedRoute` oculta o redirige páginas según roles y permisos para la experiencia de usuario, pero esto no sustituye la autorización del backend. No trates la validación del frontend como control de seguridad.
- Al cambiar una llamada o el contrato de un endpoint, comprueba los controladores/rutas del backend y mantén compatibles los nombres de campos, estados, errores y respuestas.
- No guardes secretos en variables `VITE_*`: se incorporan al bundle del navegador y son visibles para el usuario.

## Cambios de dependencias

Reutiliza React, React Router, React Icons y las herramientas ya instaladas. Si una dependencia es necesaria, modifica `package.json` y el lockfile correspondiente; evita añadir una biblioteca para una funcionalidad trivial que encaje con los patrones existentes.
