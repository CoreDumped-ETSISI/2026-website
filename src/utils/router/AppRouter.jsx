import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import MainLayout from "../../components/layout/MainLayout/MainLayout";
import {
    AdminPageSkeleton,
    ConocenosSkeleton,
    ContactoPageSkeleton,
    DelayedBlock,
    HemerotecaPageSkeleton,
    PostsPageSkeleton,
    SignInPageSkeleton,
    TablonPageSkeleton,
    TiendaPageSkeleton,
    getDevSlowDelay,
} from "../../common/Loading/Loading";

function lazyPage(importer) {
    return lazy(() => {
        const delay = getDevSlowDelay("chunk");
        if (delay > 0) {
            return Promise.all([
                importer(),
                new Promise((resolve) => setTimeout(resolve, delay)),
            ]).then(([mod]) => mod);
        }
        return importer();
    });
}

const Conocenos = lazyPage(() => import("../../pages/Conocenos/Conocenos"));
const Academies = lazyPage(() => import("../../pages/Academies/Academies"));
const Blog = lazyPage(() => import("../../pages/Blog/Blog"));
const Hemeroteca = lazyPage(() => import("../../pages/Hemeroteca/Hemeroteca"));
const Tienda = lazyPage(() => import("../../pages/Tienda/Tienda"));
const Tablon = lazyPage(() => import("../../pages/Tablon/Tablon"));
const Contacto = lazyPage(() => import("../../pages/Contacto/Contacto"));
const SignIn = lazyPage(() => import("../../pages/Login/SignIn"));
const AdminPanel = lazyPage(() => import("../../pages/Admin/AdminPanel"));

function withSkeleton(element, fallback) {
    return (
        <Suspense fallback={<DelayedBlock>{fallback}</DelayedBlock>}>
            {element}
        </Suspense>
    );
}

export default function AppRouter() {
    return (
        <BrowserRouter>
            <Routes>
                <Route element={<MainLayout />}>
                    <Route index element={withSkeleton(<Conocenos />, <ConocenosSkeleton />)} />
                    <Route path="/academies" element={withSkeleton(<Academies />, <PostsPageSkeleton />)} />
                    <Route path="/academies/:slug" element={withSkeleton(<Academies />, <PostsPageSkeleton />)} />
                    <Route path="/blog" element={withSkeleton(<Blog />, <PostsPageSkeleton />)} />
                    <Route path="/blog/:slug" element={withSkeleton(<Blog />, <PostsPageSkeleton />)} />
                    <Route path="/hemeroteca" element={withSkeleton(<Hemeroteca />, <HemerotecaPageSkeleton />)} />
                    <Route path="/hemeroteca/:slug" element={withSkeleton(<Hemeroteca />, <HemerotecaPageSkeleton />)} />
                    <Route path="/tienda" element={withSkeleton(<Tienda />, <TiendaPageSkeleton />)} />
                    <Route path="/tienda/:slug" element={withSkeleton(<Tienda />, <TiendaPageSkeleton />)} />
                    <Route path="/tablon" element={withSkeleton(<Tablon />, <TablonPageSkeleton />)} />
                    <Route path="/contacto" element={withSkeleton(<Contacto />, <ContactoPageSkeleton />)} />
                    <Route path="/login" element={withSkeleton(<SignIn />, <SignInPageSkeleton />)} />
                    <Route path="/auth/callback" element={withSkeleton(<SignIn />, <SignInPageSkeleton />)} />
                    <Route path="/reset-password" element={withSkeleton(<SignIn />, <SignInPageSkeleton />)} />
                    <Route path="/admin" element={withSkeleton(<AdminPanel />, <AdminPageSkeleton />)} />
                    <Route path="/admin/:section" element={withSkeleton(<AdminPanel />, <AdminPageSkeleton />)} />
                </Route>
            </Routes>
        </BrowserRouter>
    );
}
