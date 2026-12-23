import ThemeToggle from './ThemeToggle';
import { Link } from 'react-router-dom';
import Brand from './Brand';
import LogoutButton from './LogoutButton';
import Searchbar from './Searchbar';

export default function Navbar() {
  return (
    <header className="relative z-60 border-b border-slate-200 bg-white px-4 sm:px-10">
      <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 py-4">
        <Link className="flex" to="/home" aria-label="myDrive home">
          <Brand />
        </Link>
        <div className="order-last w-full md:order-none md:max-w-lg md:flex-1">
          <Searchbar />
        </div>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <LogoutButton />
        </div>
      </nav>
    </header>
  );
}
