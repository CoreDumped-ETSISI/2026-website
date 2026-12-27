import { BrowserRouter, Routes, Route } from "react-router-dom";

import Conocenos from "../../pages/Conocenos/Conocenos";
import MainLayout from "../../components/layout/MainLayout/MainLayout";
import Tienda from "../../pages/Tienda/Tienda";
import Tablon from "../../pages/Tablon/Tablon";
import Contacto from "../../pages/Contacto/Contacto";
import SignIn from "../../pages/Login/SignIn";

export default function AppRouter() {
    return (
        <BrowserRouter>
            <Routes>
                <Route element={<MainLayout />}>
                    <Route index element={<Conocenos />} />
                    <Route path="/tienda" element={<Tienda />} />
                    <Route path="/tablon" element={<Tablon />} />
                    <Route path="/contacto" element={<Contacto />} />
                    <Route path="/login" element={<SignIn />} />
                    <Route path="/auth/callback" element={<SignIn />} />
                    <Route path="/reset-password" element={<SignIn />} />

                </Route>
            </Routes>
        </BrowserRouter>
    );
}