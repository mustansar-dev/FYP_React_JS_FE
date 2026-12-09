import { ICONS, addOnIcon, facilityIcon, sportIcon } from './iconData';

export { addOnIcon, facilityIcon, sportIcon };

/**
 * Line icon from the shared PlaySpot set. Decorative by default (hidden from screen readers);
 * pass `title` when the icon is the only thing that explains a control.
 */
export default function Icon({
  name,
  size = 20,
  strokeWidth = 1.8,
  className = '',
  title,
  ...rest
}) {
  const shapes = ICONS[name] || ICONS.facility;
  return (
    <svg
      className={`ps-icon ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {shapes.map(([Tag, attributes], index) => (
        <Tag key={index} {...attributes} />
      ))}
    </svg>
  );
}

/** Icon followed by text, e.g. a facility tag or a sport chip. */
export function IconLabel({ icon, children, className = '', size = 16 }) {
  return (
    <span className={`icon-label ${className}`.trim()}>
      <Icon name={icon} size={size} />
      {children !== undefined && children !== null ? (
        <span>{children}</span>
      ) : null}
    </span>
  );
}

export const SportLabel = ({ sport, children, ...rest }) => (
  <IconLabel icon={sportIcon(sport)} {...rest}>
    {children ?? (typeof sport === 'object' ? sport?.name : sport)}
  </IconLabel>
);
export const FacilityLabel = ({ name, children, ...rest }) => (
  <IconLabel icon={facilityIcon(name)} {...rest}>
    {children ?? name}
  </IconLabel>
);
