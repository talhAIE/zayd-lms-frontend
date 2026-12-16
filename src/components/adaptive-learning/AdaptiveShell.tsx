import {useEffect,useRef,type ReactNode} from 'react';
import {Link,useLocation} from 'react-router-dom';
import Logo from '@/assets/zayd-logo.png';
import './adaptive-learning.css';
/** Feature-owned presentation shell; no normal LMS engagement/session effects. */
export function AdaptiveShell({children}:{children:ReactNode}){
 const location=useLocation(),main=useRef<HTMLElement>(null);
 useEffect(()=>{main.current?.focus();},[location.pathname]);
 return <div className="adaptive-learning"><a className="ad-skip" href="#adaptive-main">Skip to content</a><header className="ad-top"><Link to="/student/courses" aria-label="Zayd courses"><img src={Logo} alt="Zayd"/></Link><span>Adaptive Learning <b>STEP</b></span><Link to="/student/courses">Back to courses</Link></header><main id="adaptive-main" tabIndex={-1} ref={main} className="ad-main">{children}</main></div>;
}
