def enter_restored_salon(read_startup, public_travel):
    """Original empty-roster startup can override saved room with Adoption Center."""
    row=read_startup()
    if row['area']!='Salon':
        adoption=row['area']=='Adoption Center'
        public_travel('global66aacc' if adoption else 'global66ab54',0x3c90 if adoption else 0x3ca4,'Salon')
    return row
