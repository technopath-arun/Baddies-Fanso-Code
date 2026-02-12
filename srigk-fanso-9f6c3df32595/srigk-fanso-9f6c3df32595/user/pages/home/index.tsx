/**
 * Landing Page - Next.js + Ant Design + SCSS Modules Version
 * Converted from Lovable's React/Tailwind implementation
 */
import { EyeOutlined, EyeInvisibleOutlined, SearchOutlined, MenuOutlined } from '@ant-design/icons';
import { Button, Input } from 'antd';
import classNames from 'classnames';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { connect } from 'react-redux';
import style from './landing.module.scss';
// Dynamic imports for code splitting (adapt paths to your project)
// const Banners = dynamic(() => import('@components/common/banner'));
interface IProps {
  settings?: any;
  user?: any;
}
function LandingPage({ user, settings }: IProps) {
  const [showLoginView, setShowLoginView] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);
  const navItems = ['DISCOVER', 'MAGAZINE', 'PRINTS', 'SHOP', 'MEDIA'];
  // Carousel images - replace with your actual imports/URLs
  const slides = [
    { image: '/images/carousel-1.jpg' },
    { image: '/images/carousel-2.jpg' },
  ];
  // Auto-advance carousel
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);
  const goToSlide = (index: number) => {
    setCurrentSlide(index);
  };
  return (
    <div className={style['landing-page']}>
      <div className={style['page-wrapper']}>
        {/* Header */}
        <header className={style.header}>
          <div className={style['header-content']}>
            <div className={style['header-left']}>
              {/* Logo */}
              <div className={style.logo}>
                <img src="/images/logo-icon.png" alt="Baddies" className={style['logo-icon']} />
                <span className={style['logo-text']}>BADDIES.</span>
              </div>
              {/* Desktop Navigation */}
              <nav className={style['desktop-nav']}>
                {navItems.map((item) => (
                  <Link key={item} href="#" className={style['nav-link']}>
                    {item}
                  </Link>
                ))}
              </nav>
            </div>
            <div className={style['header-right']}>
              {/* Search */}
              <div className={style['search-wrapper']}>
                <Input
                  prefix={<SearchOutlined />}
                  placeholder="search"
                  className={style['search-input']}
                />
              </div>
              {/* Actions */}
              <Button
                type="text"
                className={style['join-btn']}
                onClick={() => setShowLoginView(true)}
              >
                <span className={style['mobile-text']}>Login</span>
                <span className={style['desktop-text']}>JOIN</span>
              </Button>
              <Button className={style['apply-btn']}>APPLY</Button>
              <Button type="text" className={style['menu-btn']} icon={<MenuOutlined />} />
            </div>
          </div>
        </header>
        {/* Header Separator */}
        <img src="/images/header-separator.png" alt="" className={style['header-separator']} />
        {/* Scrollable Content */}
        <div className={style['content-area']}>
          {/* Marquee Banner */}
          <div className={style.marquee}>
            <img src="/images/marquee-cherries.png" alt="Baddies cherries" />
          </div>
          {/* Main Content */}
          <main className={style['main-content']}>
            <div className={style['content-grid']}>
              {/* Left: Image Carousel */}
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
                {/* Dots */}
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
              {/* Right: Login Form */}
              <div
                className={classNames(style['login-section'], {
                  [style['visible-mobile']]: showLoginView,
                })}
              >
                <div className={style['login-form']}>
                  {/* Headline */}
                  <div className={style.headline}>
                    <h1>
                      <span>THE GOOD </span>
                      <span className={style.pink}>GIRLS</span>
                      <span> GONE </span>
                      <span className={style.pink}>BAD</span>
                    </h1>
                    <p className={style.hashtag}>#BADDIES</p>
                  </div>
                  {/* Form Fields */}
                  <div className={style['form-fields']}>
                    <div className={style['form-group']}>
                      <label>LOGIN</label>
                      <div className={style['input-wrapper']}>
                        <Input placeholder="••••••••••" className={style['form-input']} />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className={style['toggle-password']}
                        >
                          {showPassword ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                        </button>
                      </div>
                    </div>
                    <div className={style['form-group']}>
                      <label>PASSWORD</label>
                      <Input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="admin"
                        className={style['form-input']}
                      />
                    </div>
                    <Button className={style['signin-btn']}>SIGN IN</Button>
                    <div className={style['forgot-link']}>
                      <Link href="#">Forgot Password?</Link>
                    </div>
                    {/* Twitter Login */}
                    <Button className={style['twitter-btn']}>
                      <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                      LOGIN / SIGN UP WITH TWITTER
                    </Button>
                    {/* Terms Section */}
                    <div className={style['terms-section']}>
                      <p>
                        BY SIGNING UP YOU AGREE TO OUR{' '}
                        <Link href="#">TERMS OF SERVICE</Link> AND{' '}
                        <Link href="#">PRIVACY POLICY</Link>, AND CONFIRM THAT YOU ARE AT LEAST 18
                        YEARS OLD.
                      </p>
                      <p>
                        VISIT <Link href="#">HELP CENTER</Link> FOR ANY HELP IF YOU ARE NOT ABLE TO
                        LOGIN WITH YOUR EXISTING BADDIES ACCOUNT
                      </p>
                      <div className={style['signup-link']}>
                        <p>DON'T HAVE AN ACCOUNT YET?</p>
                        <Link href="#">Sign up for Baddies</Link>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
        {/* Footer */}
        <footer className={style.footer}>
          <div className={style['footer-content']}>
            <div className={style['footer-links']}>
              <Link href="#">PRIVACY</Link>
              <Link href="#">TERMS</Link>
              <Link href="#">DMCA</Link>
              <Link href="#">USC 2257</Link>
              <Link href="#">COOKIES</Link>
            </div>
            <div className={style['footer-brand']}>
              <span className={style['brand-name']}>BADDIES.</span>
              <span className={style['copyright']}>© 2025</span>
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
const mapStates = (state: any) => ({
  user: { ...state.user.current },
  settings: { ...state.settings },
});
const mapDispatch = {};
export default connect(mapStates, mapDispatch)(LandingPage);
