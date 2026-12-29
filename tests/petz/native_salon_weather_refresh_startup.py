def enter_restored_salon(read_startup, public_travel):
    """Original empty-roster startup can override saved room with Adoption Center; the Toy Case travels there too."""
    row=read_startup()
    if row['area']!='Salon':
        public_travel('global66ab54',0x3ca4,'Salon')
    return row
