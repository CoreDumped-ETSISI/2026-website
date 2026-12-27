import { BrowserRouter, Routes, Route } from "react-router-dom";

import Conocenos from "../../pages/Conocenos/Conocenos";
import MainLayout from "../../components/layout/MainLayout/MainLayout";
import Tienda from "../../pages/Tienda/Tienda";
import Tablon from "../../pages/Tablon/Tablon";
import Contacto from "../../pages/Contacto/Contacto";
import SingIn from "../../pages/Login/SingIn";

export default function AppRouter() {
    return (
        <BrowserRouter>
            <Routes>
                <Route element={<MainLayout />}>
                    <Route index element={<Conocenos />} />
                    <Route path="/tienda" element={<Tienda />} />
                    <Route path="/tablon" element={<Tablon />} />
                    <Route path="/contacto" element={<Contacto />} />
                    <Route path="/login" element={<SingIn />} />
                    <Route path="/auth/callback" element={<SingIn />} />
                    <Route path="/reset-password" element={<SingIn />} />

                </Route>
            </Routes>
        </BrowserRouter>
    );
}