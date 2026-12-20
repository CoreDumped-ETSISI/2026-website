import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import '@mantine/core/styles.css';
import '@mantine/carousel/styles.css';
import './styles/ui.css';
import 'leaflet/dist/leaflet.css';
import {ComponentPreviews, useInitial} from "./dev";

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
            <App/>
    </React.StrictMode>
);