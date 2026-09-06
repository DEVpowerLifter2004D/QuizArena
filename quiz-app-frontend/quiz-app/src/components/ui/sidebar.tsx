import { cn } from '@/lib/utils';
import { Link } from 'react-router-dom';
import React, { useState, createContext, useContext } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

interface Links {
  label: string;
  to: string;
  icon: React.JSX.Element | React.ReactNode;
}

interface SidebarContextProps {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  animate: boolean;
}

const SidebarContext = createContext<SidebarContextProps | undefined>(undefined);

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error('useSidebar must be used within a SidebarProvider');
  }
  return context;
};

export const SidebarProvider = ({
  children,
  open: openProp,
  setOpen: setOpenProp,
  animate = true,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) => {
  const [openState, setOpenState] = useState(false);

  const open = openProp !== undefined ? openProp : openState;
  const setOpen = setOpenProp !== undefined ? setOpenProp : setOpenState;

  return (
    <SidebarContext.Provider value={{ open, setOpen, animate }}>
      {children}
    </SidebarContext.Provider>
  );
};

export const Sidebar = ({
  children,
  open,
  setOpen,
  animate,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) => {
  return (
    <SidebarProvider open={open} setOpen={setOpen} animate={animate}>
      {children}
    </SidebarProvider>
  );
};

export const SidebarBody = (props: React.ComponentProps<typeof motion.div>) => {
  const { className, children } = props;
  return (
    <>
      <DesktopSidebar className={className}>{children as React.ReactNode}</DesktopSidebar>
      <MobileSidebar className={className}>{children as React.ReactNode}</MobileSidebar>
    </>
  );
};

export const DesktopSidebar = ({
  className,
  children,
  ...props
}: React.ComponentProps<typeof motion.div>) => {
  const { open, setOpen, animate } = useSidebar();
  const expanded = open || !animate;
  return (
    <motion.div
      className={cn(
        'h-full py-4 hidden md:flex md:flex-col flex-shrink-0',
        expanded ? 'px-4' : 'px-2',
        className
      )}
      animate={{
        width: animate ? (open ? '260px' : '64px') : '260px',
      }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      {...props}
    >
      {children}
    </motion.div>
  );
};

export const MobileSidebar = ({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) => {
  const { open, setOpen } = useSidebar();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ x: '-100%', opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '-100%', opacity: 0 }}
          transition={{ duration: 0.3, ease: 'easeInOut' }}
          className={cn(
            'fixed inset-0 z-[100] flex h-full w-full flex-col justify-between bg-surface p-6 md:hidden',
            className
          )}
        >
          <div
            className="absolute right-4 top-4 z-50 cursor-pointer text-neutral-200"
            onClick={() => setOpen(!open)}
          >
            <X />
          </div>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

type SidebarLinkProps = {
  link: Links;
  className?: string;
} & Omit<React.ComponentProps<typeof Link>, 'className' | 'to'>;

export const SidebarLink = ({
  link,
  className,
  children,
  ...props
}: SidebarLinkProps) => {
  const { open, animate } = useSidebar();
  const expanded = open || !animate;
  return (
    <Link
      to={link.to}
      className={cn(
        'flex items-center gap-3 py-2.5 transition-all',
        expanded ? 'px-3' : 'justify-center px-0',
        className
      )}
      {...props}
    >
      {link.icon}
      <motion.span
        animate={{
          display: animate ? (open ? 'inline-block' : 'none') : 'inline-block',
          opacity: animate ? (open ? 1 : 0) : 1,
        }}
        className="whitespace-nowrap text-sm transition-opacity duration-150"
      >
        {link.label}
      </motion.span>
      {expanded ? children : null}
    </Link>
  );
};
