package com.darululoom.portal.domain;

import com.darululoom.portal.security.FieldCrypto;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

/** Put @Convert(converter = EncryptedStringConverter.class) on a field to store it encrypted. */
@Converter
public class EncryptedStringConverter implements AttributeConverter<String, String> {

    @Override
    public String convertToDatabaseColumn(String attribute) {
        return attribute == null || attribute.isEmpty() ? attribute : FieldCrypto.encrypt(attribute);
    }

    @Override
    public String convertToEntityAttribute(String dbData) {
        return dbData == null || dbData.isEmpty() ? dbData : FieldCrypto.decrypt(dbData);
    }
}
