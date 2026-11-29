import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export default function middleware(request: NextRequest) {
    const pathname = request.nextUrl.pathname;

    // Public routes that don't need authentication
    const publicRoutes = ['/about', '/features', '/pricing', '/contact', '/stores'];

    // Auth routes (login, signup, forgot password, etc.)
    const authRoutes = ['/auth/admin/login', '/auth/super-admin/login', '/auth/forgot-password', '/auth/sign-in', '/auth/sign-up'];

    // Check if route is public or auth
    const isPublicRoute = publicRoutes.some(route => pathname === route || pathname.startsWith('/stores/'));
    const isAuthRoute = authRoutes.some(route => pathname.startsWith(route));

    // Base URL (/) - handled by page.tsx client-side redirect
    if (pathname === '/') {
        return NextResponse.next();
    }

    // If it's a public or auth route, allow access
    if (isPublicRoute || isAuthRoute) {
        return NextResponse.next();
    }

    // Check for authentication token
    const token = request.cookies.get('token')?.value ||
        request.cookies.get('admin_token')?.value ||
        request.headers.get('authorization')?.replace('Bearer ', '');

    // If no token and trying to access protected route, redirect to login
    if (!token) {
        const loginUrl = new URL('/auth/admin/login', request.url);
        loginUrl.searchParams.set('redirect', pathname);
        return NextResponse.redirect(loginUrl);
    }

    // Allow access if authenticated
    return NextResponse.next();
}

export { middleware as proxy };

export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - api (API routes)
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - images (public images directory)
         * - logo.png, dhol-logo.svg, favicon.ico (public root assets)
         */
        '/((?!api|_next/static|_next/image|images|logo.png|dhol-logo.svg|favicon.ico).*)',
    ],
};
