/**
 * Landing Page - Next.js + Ant Design + SCSS Modules Version
 * Converted from Lovable's React/Tailwind implementation
 */
import { EyeOutlined, EyeInvisibleOutlined, SearchOutlined } from '@ant-design/icons';
import { Button, Input, Form, message } from 'antd';
import classNames from 'classnames';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { connect, ConnectedProps } from 'react-redux';
import { login } from '@redux/auth/actions';
import style from './home/landing.module.scss';
import { authService, userService } from '@services/index';
import Router from 'next/router';

// Redux connection
const mapStates = (state: any) => ({
    user: { ...state.user.current },
    settings: { ...state.settings },
    loginAuth: { ...state.auth.loginAuth }
});

const mapDispatch = {
    handleLogin: login
};

const connector = connect(mapStates, mapDispatch);

type PropsFromRedux = ConnectedProps<typeof connector>;

function LandingPage({ user, settings, loginAuth, handleLogin }: PropsFromRedux) {
    const [showLoginView, setShowLoginView] = useState(false);
    const [view, setView] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
    const [loading, setLoading] = useState(false);
    const [currentSlide, setCurrentSlide] = useState(0);
    const [form] = Form.useForm();
    const [registerForm] = Form.useForm();

    const navItems = ['DISCOVER', 'MAGAZINE', 'PRINTS', 'SHOP', 'MEDIA'];

    const slides = [
        { image: '/images/carousel-1.jpg' },
        { image: '/images/carousel-2.jpg' }
    ];

    // Check login status redirect
    useEffect(() => {
        const checkLogin = async () => {
            const token = authService.getToken();
            if (!token) return;
            try {
                const user = await userService.me({ Authorization: token });
                if (user.data && !user.data.isPerformer) {
                    Router.push('/home');
                } else if (user.data && user.data.isPerformer) {
                    Router.push(`/${user.data.username}`);
                }
            } catch (e) {
                // Token invalid
            }
        }
        checkLogin();
    }, []);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentSlide((prev) => (prev + 1) % slides.length);
        }, 5000);
        return () => clearInterval(timer);
    }, [slides.length]);

    const goToSlide = (index: number) => {
        setCurrentSlide(index);
    };

    const onLogin = (values: any) => {
        handleLogin(values);
    };

    const onRegister = async (values: any) => {
        try {
            setLoading(true);
            await authService.register(values);
            message.success('Sign up success! Logging you in...');
            // Auto login after register
            handleLogin({ username: values.email, password: values.password });
        } catch (e: any) {
            const err = await e;
            message.error(err?.message || 'Error occurred during sign up');
        } finally {
            setLoading(false);
        }
    };

    const toggleView = () => {
        setView(view === 'LOGIN' ? 'REGISTER' : 'LOGIN');
    };

    return (
        <div className={style['landing-page']}>
            <div className={style['page-wrapper']}>
                {/* Header */}
                <header className={style.header}>
                    <div className={style['header-content']}>
                        <div className={style['header-left']}>
                            <div className={style.logo}>
                                <img src="/images/logo-icon.png" alt="Baddies" className={style['logo-icon']} />
                                <span className={style['logo-text']}>BADDIES.</span>
                            </div>
                            <nav className={style['desktop-nav']}>
                                {navItems.map((item) => (
                                    <Link key={item} href="#" className={style['nav-link']}>
                                        {item}
                                    </Link>
                                ))}
                            </nav>
                        </div>
                        <div className={style['header-right']}>
                            <div className={style['search-wrapper']}>
                                <Input
                                    prefix={<SearchOutlined />}
                                    placeholder="search"
                                    className={style['search-input']}
                                />
                            </div>
                            <Button
                                type="text"
                                className={style['join-btn']}
                                onClick={() => setShowLoginView(true)}
                            >
                                <span className={style['mobile-text']}>{view === 'LOGIN' ? 'Login' : 'Sign Up'}</span>
                                <span className={style['desktop-text']}>JOIN</span>
                            </Button>
                            <Button className={style['apply-btn']}>APPLY</Button>
                            <Button type="text" className={style['menu-btn']}>
                                <img src="/images/menu-icon.png" alt="Menu" className={style['menu-icon-img']} />
                            </Button>
                        </div>
                    </div>
                </header>

                <img src="/images/header-separator.png" alt="" className={style['header-separator']} />

                <div className={style['content-area']}>
                    <div className={style.marquee}>
                        <img src="/images/marquee-cherries.png" alt="Baddies cherries" />
                    </div>

                    <main className={style['main-content']}>
                        <div className={style['content-grid']}>
                            <div
                                className={classNames(style['carousel-section'], {
                                    [style['hidden-mobile']]: showLoginView,
                                })}
                            >
                                <div className={style.carousel}>
                                    {slides.map((slideData, index) => (
                                        <div
                                            key={index}
                                            className={classNames(style['carousel-slide'], {
                                                [style.active]: index === currentSlide,
                                            })}
                                        >
                                            <img src={slideData.image} alt={`Slide ${index + 1}`} />
                                        </div>
                                    ))}
                                </div>
                                <div className={style['carousel-dots']}>
                                    {slides.map((_, index) => (
                                        <button
                                            key={index}
                                            onClick={() => goToSlide(index)}
                                            className={classNames(style.dot, {
                                                [style.active]: index === currentSlide,
                                            })}
                                        />
                                    ))}
                                </div>
                            </div>

                            <div
                                className={classNames(style['login-section'], {
                                    [style['visible-mobile']]: showLoginView,
                                })}
                            >
                                <div className={style['login-form']}>
                                    <div className={style.headline}>
                                        <h1>
                                            <span>THE GOOD </span>
                                            <span className={style.pink}>GIRLS</span>
                                            <span> GONE </span>
                                            <span className={style.pink}>BAD</span>
                                        </h1>
                                        <p className={style.hashtag}>#BADDIES</p>
                                    </div>

                                    {view === 'LOGIN' ? (
                                        <>
                                            <Form
                                                form={form}
                                                onFinish={onLogin}
                                                layout="vertical"
                                                className={style['form-fields']}
                                            >
                                                <div className={style['form-group']}>
                                                    <label>LOGIN</label>
                                                    <Form.Item
                                                        name="username"
                                                        rules={[{ required: true, message: 'Please enter your username!' }]}
                                                        style={{ marginBottom: 0 }}
                                                    >
                                                        <Input
                                                            placeholder="ADMIN"
                                                            className={style['form-input']}
                                                        />
                                                    </Form.Item>
                                                </div>

                                                <div className={style['form-group']}>
                                                    <label style={{ marginTop: '1rem' }}>PASSWORD</label>
                                                    <Form.Item
                                                        name="password"
                                                        rules={[{ required: true, message: 'Please enter your password!' }]}
                                                        style={{ marginBottom: 0 }}
                                                    >
                                                        <Input.Password
                                                            placeholder="..........."
                                                            className={style['form-input']}
                                                            iconRender={visible => (visible ? <EyeOutlined className={style['toggle-password']} /> : <EyeInvisibleOutlined className={style['toggle-password']} />)}
                                                        />
                                                    </Form.Item>
                                                </div>

                                                <Button
                                                    htmlType="submit"
                                                    loading={loginAuth.requesting}
                                                    className={style['signin-btn']}
                                                    style={{ marginTop: '1.5rem' }}
                                                >
                                                    SIGN IN
                                                </Button>
                                            </Form>

                                            <div className={style['forgot-link']}>
                                                <Link href="/auth/forgot-password">FORGOT PASSWORD?</Link>
                                            </div>

                                            <Button className={style['twitter-btn']}>
                                                {/* X Icon */}
                                                <svg viewBox="0 0 24 24" fill="currentColor" style={{ height: '1rem', width: '1rem', marginRight: '0.5rem' }}>
                                                    <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
                                                </svg>
                                                LOGIN / SIGN UP WITH TWITTER
                                            </Button>

                                            <div className={style['terms-section']}>
                                                <p>
                                                    BY SIGNING UP YOU AGREE TO OUR{' '}
                                                    <Link href="#">TERMS OF SERVICE</Link> AND{' '}
                                                    <Link href="#">PRIVACY POLICY</Link>, AND CONFIRM THAT YOU ARE AT LEAST 18
                                                    YEARS OLD.
                                                </p>
                                                <p style={{ marginTop: '1rem' }}>
                                                    VISIT <Link href="#" style={{ color: 'hsl(318, 100%, 75%)' }}>HELP CENTER</Link> FOR ANY HELP IF YOU ARE NOT ABLE TO
                                                    LOGIN WITH YOUR EXISTING BADDIES ACCOUNT
                                                </p>
                                                <div className={style['signup-link']} style={{ marginTop: '1rem' }}>
                                                    <p>DON'T HAVE AN ACCOUNT YET?</p>
                                                    <a onClick={toggleView} style={{ cursor: 'pointer', color: 'hsl(318, 100%, 75%)' }}>SIGN UP FOR BADDIES</a>
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        /* REGISTER FORM */
                                        <>
                                            <Form
                                                form={registerForm}
                                                onFinish={onRegister}
                                                layout="vertical"
                                                className={style['form-fields']}
                                                initialValues={{ gender: 'male' }}
                                            >
                                                <div style={{ display: 'flex', gap: '10px' }}>
                                                    <div className={style['form-group']} style={{ flex: 1 }}>
                                                        <label style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: '1.25rem', color: 'white', marginBottom: '0.5rem', display: 'block' }}>FIRST NAME</label>
                                                        <Form.Item
                                                            name="firstName"
                                                            rules={[{ required: true, message: 'Missing first name' }]}
                                                            style={{ marginBottom: 0 }}
                                                        >
                                                            <Input placeholder="FIRST NAME" className={style['form-input']} />
                                                        </Form.Item>
                                                    </div>
                                                    <div className={style['form-group']} style={{ flex: 1 }}>
                                                        <label style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: '1.25rem', color: 'white', marginBottom: '0.5rem', display: 'block' }}>LAST NAME</label>
                                                        <Form.Item
                                                            name="lastName"
                                                            rules={[{ required: true, message: 'Missing last name' }]}
                                                            style={{ marginBottom: 0 }}
                                                        >
                                                            <Input placeholder="LAST NAME" className={style['form-input']} />
                                                        </Form.Item>
                                                    </div>
                                                </div>

                                                <div className={style['form-group']}>
                                                    <label style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: '1.25rem', color: 'white', marginBottom: '0.5rem', display: 'block', marginTop: '0.5rem' }}>USERNAME</label>
                                                    <Form.Item
                                                        name="username"
                                                        rules={[
                                                            { required: true, message: 'Missing username' },
                                                            { min: 3, message: 'Min 3 chars' },
                                                            { pattern: /^[a-z0-9]+$/g, message: 'Lowercase alphanumeric only' }
                                                        ]}
                                                        style={{ marginBottom: 0 }}
                                                    >
                                                        <Input placeholder="USERNAME" className={style['form-input']} />
                                                    </Form.Item>
                                                </div>

                                                <div className={style['form-group']}>
                                                    <label style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: '1.25rem', color: 'white', marginBottom: '0.5rem', display: 'block', marginTop: '0.5rem' }}>EMAIL</label>
                                                    <Form.Item
                                                        name="email"
                                                        rules={[{ required: true, type: 'email', message: 'Invalid email' }]}
                                                        style={{ marginBottom: 0 }}
                                                    >
                                                        <Input placeholder="EMAIL" className={style['form-input']} />
                                                    </Form.Item>
                                                </div>

                                                <div className={style['form-group']}>
                                                    <label style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: '1.25rem', color: 'white', marginBottom: '0.5rem', display: 'block', marginTop: '0.5rem' }}>PASSWORD</label>
                                                    <Form.Item
                                                        name="password"
                                                        rules={[
                                                            { required: true, message: 'Missing password' },
                                                            { min: 6, message: 'Min 6 chars' }
                                                        ]}
                                                        style={{ marginBottom: 0 }}
                                                    >
                                                        <Input.Password
                                                            placeholder="..........."
                                                            className={style['form-input']}
                                                        />
                                                    </Form.Item>
                                                </div>

                                                <Button
                                                    htmlType="submit"
                                                    loading={loading}
                                                    className={style['signin-btn']}
                                                    style={{ marginTop: '2rem' }}
                                                >
                                                    CREATE ACCOUNT
                                                </Button>
                                            </Form>

                                            <div className={style['terms-section']}>
                                                <div className={style['signup-link']}>
                                                    <p>ALREADY HAVE AN ACCOUNT?</p>
                                                    <a onClick={toggleView} style={{ cursor: 'pointer', color: '#ff0066' }}>LOG IN HERE</a>
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </main>
                </div>

                <footer className={style.footer}>
                    {/* Mobile Footer */}
                    <div className={style['footer-mobile']}>
                        <div className={style['footer-mobile-left']}>
                            <div className={style['footer-logo']}>
                                <img src="/images/logo-icon.png" alt="Baddies" className={style['footer-logo-icon']} />
                                <span className={style['footer-logo-text']}>BADDIES.</span>
                            </div>
                            <div className={style['footer-social-icons']}>
                                <a href="#" aria-label="Instagram">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><rect x="2" y="2" width="20" height="20" rx="5" ry="5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="17.5" cy="6.5" r="1.5" /></svg>
                                </a>
                                <a href="#" aria-label="TikTok">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" /></svg>
                                </a>
                                <a href="#" aria-label="X">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
                                </a>
                                <a href="#" aria-label="Facebook">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>
                                </a>
                                <a href="#" aria-label="YouTube">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19.1c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.43z" /><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" /></svg>
                                </a>
                            </div>
                            <p className={style['footer-copyright']}>Baddies, Inc. 2025. All rights reserved.</p>
                        </div>
                        <div className={style['footer-mobile-right']}>
                            <div className={style['footer-mobile-col']}>
                                <p className={style['footer-heading']}>Baddies Investors</p>
                                <p className={style['footer-subheading']}>CUSTOMER SERVICE & FAQ</p>
                                <div className={style['footer-divider']} />
                                <ul className={style['footer-link-list']}>
                                    <li><a href="#">PRESS RELEASES</a></li>
                                    <li><a href="#">PRESS INQUIRIES</a></li>
                                    <li><a href="#">INVESTOR INQUIRIES</a></li>
                                    <li><a href="#">BUSINESS & LICENSING INQUIRIES</a></li>
                                </ul>
                            </div>
                            <div className={style['footer-mobile-col']}>
                                <ul className={style['footer-link-list']}>
                                    <li><a href="#">Terms Of Use</a></li>
                                    <li><a href="#">Privacy Policy</a></li>
                                    <li><a href="#">Your Privacy Rights</a></li>
                                    <li><a href="#">Complaints Policy</a></li>
                                    <li><a href="#">California Privacy Policy</a></li>
                                    <li><a href="#">18 U.S.C & 2257 Statement</a></li>
                                    <li><a href="#">Biometric Data Privacy & Retention Policy</a></li>
                                    <li><a href="#">DMCA Policy</a></li>
                                    <li><a href="#">Do Not Sell</a></li>
                                    <li><a href="#">Accessibility Statement</a></li>
                                    <li><a href="#">Community Guidelines</a></li>
                                </ul>
                            </div>
                        </div>
                    </div>

                    {/* Desktop Footer */}
                    <div className={style['footer-desktop']}>
                        <div className={style['footer-desktop-brand']}>
                            <span className={style['footer-brand-name']}>BADDIES.</span>
                            <p className={style['footer-copyright']}>Baddies, Inc. 2025. All rights reserved.</p>
                            <div className={style['footer-social-icons']}>
                                <a href="#" aria-label="Instagram">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><rect x="2" y="2" width="20" height="20" rx="5" ry="5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="17.5" cy="6.5" r="1.5" /></svg>
                                </a>
                                <a href="#" aria-label="TikTok">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" /></svg>
                                </a>
                                <a href="#" aria-label="X">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
                                </a>
                                <a href="#" aria-label="Facebook">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>
                                </a>
                                <a href="#" aria-label="YouTube">
                                    <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19.1c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.43z" /><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" /></svg>
                                </a>
                            </div>
                        </div>
                        <div className={style['footer-desktop-investors']}>
                            <h4 className={style['footer-heading']}>BADDIES INVESTORS</h4>
                            <p className={style['footer-subheading']}>CUSTOMER SERVICE & FAQ</p>
                            <div className={style['footer-divider']} />
                            <ul className={style['footer-link-list']}>
                                <li><a href="#">PRESS RELEASES</a></li>
                                <li><a href="#">PRESS INQUIRIES</a></li>
                                <li><a href="#">INVESTOR INQUIRIES</a></li>
                                <li><a href="#">BUSINESS & LICENSING INQUIRIES</a></li>
                            </ul>
                        </div>
                        <div className={style['footer-desktop-legal1']}>
                            <ul className={style['footer-link-list']}>
                                <li><a href="#">Terms Of Use</a></li>
                                <li><a href="#">Privacy Policy</a></li>
                                <li><a href="#">Your Privacy Rights</a></li>
                                <li><a href="#">Complaints Policy</a></li>
                                <li><a href="#">California Privacy Policy</a></li>
                                <li><a href="#">18 U.S.C & 2257 Statement</a></li>
                            </ul>
                        </div>
                        <div className={style['footer-desktop-legal2']}>
                            <ul className={style['footer-link-list']}>
                                <li><a href="#">Biometric Data Privacy & Retention Policy</a></li>
                                <li><a href="#">DMCA Policy</a></li>
                                <li><a href="#">Do Not Sell</a></li>
                                <li><a href="#">Accessibility Statement</a></li>
                                <li><a href="#">Community Guidelines</a></li>
                            </ul>
                        </div>
                    </div>
                </footer>
            </div>
        </div>
    );
}

LandingPage.authenticate = false;
LandingPage.noredirect = true;
LandingPage.layout = 'blank';

export default connector(LandingPage);
