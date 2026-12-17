interface Props {
  name: string
  alt: string
  sizes?: string
  eager?: boolean
  className?: string
}

export default function Scene({ name, alt, sizes = '100vw', eager, className = '' }: Props) {
  return (
    <img
      src={`/cenas/${name}-1920.webp`}
      srcSet={`/cenas/${name}-960.webp 960w, /cenas/${name}-1920.webp 1920w, /cenas/${name}-2880.webp 2880w`}
      sizes={sizes} alt={alt} draggable={false} loading={eager ? 'eager' : 'lazy'}
      className={`size-full object-cover ${className}`}
    />
  )
}
