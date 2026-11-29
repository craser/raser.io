// ABOUTME: The Ask the Archive icon: a solid two-hemisphere brain, the Font Awesome Free "brain" glyph (fa-brain in Hack Nerd Font).
// ABOUTME: Font Awesome Free icons are CC BY 4.0 (https://fontawesome.com/license/free). Filled with currentColor to follow the theme.

const BRAIN = 'M8.9 1Q9.92 1.01 10.61 1.71Q11.31 2.41 11.31 3.4V20.59Q11.31 21.59 10.6 22.29Q9.89 22.99 8.9 23Q7.96 23.01 7.29 22.38Q6.61 21.75 6.52 20.85Q6.17 20.94 5.82 20.94Q4.68 20.94 3.86 20.12Q3.05 19.31 3.06 18.19Q3.06 17.76 3.22 17.27Q2.23 16.91 1.62 16.03Q1 15.14 1 14.06Q1 13.05 1.54 12.21Q2.07 11.37 2.97 10.95Q2.37 10.21 2.37 9.25Q2.37 8.28 2.99 7.51Q3.61 6.74 4.54 6.55Q4.43 6.2 4.43 5.81Q4.43 4.85 5.03 4.11Q5.62 3.36 6.52 3.14Q6.61 2.23 7.29 1.62Q7.96 1 8.9 1ZM15.1 1Q16.03 1 16.71 1.62Q17.4 2.23 17.49 3.14Q18.4 3.36 18.98 4.11Q19.57 4.85 19.57 5.81Q19.57 6.2 19.46 6.55Q20.39 6.74 21.01 7.51Q21.63 8.28 21.63 9.25Q21.63 10.21 21.03 10.95Q21.93 11.37 22.46 12.21Q23 13.05 23 14.06Q23 15.15 22.39 16.03Q21.79 16.9 20.79 17.27Q20.94 17.73 20.94 18.19Q20.95 19.33 20.14 20.14Q19.32 20.94 18.19 20.94Q17.84 20.94 17.49 20.85Q17.4 21.75 16.71 22.38Q16.03 23.01 15.1 23Q14.11 22.99 13.4 22.29Q12.69 21.59 12.69 20.59V3.4Q12.69 2.41 13.39 1.71Q14.08 1.01 15.1 1Z';

export default function BrainIcon({ className, ...props }) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="currentColor"
            stroke="none"
            className={className}
            aria-hidden="true"
            focusable="false"
            {...props}
        >
            <path d={BRAIN}/>
        </svg>
    );
}
