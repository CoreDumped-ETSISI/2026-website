import './App.css';
import AppRouter from "./utils/router/AppRouter";
import MainLayout from "./components/layout/MainLayout/MainLayout";

import {MantineProvider} from '@mantine/core';
import {LanguageProvider} from "./i18n/lang";
import {AuthProvider} from "./context/AuthContext";

function App() {

    return (
        <MantineProvider>
            <LanguageProvider>
                <AuthProvider>
                    <AppRouter>
                        <MainLayout/>
                    </AppRouter>
                </AuthProvider>
            </LanguageProvider>
        </MantineProvider>
    );
}

export default App;
