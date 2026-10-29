package com.darululoom.portal.config;

import com.fasterxml.jackson.databind.SerializationFeature;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Safety net: if an entity that holds a lazy Hibernate proxy is ever returned as JSON by mistake,
 * the proxy is written as an empty object instead of failing the whole request with HTTP 500.
 */
@Configuration
public class JacksonConfig {

    @Bean
    public Jackson2ObjectMapperBuilderCustomizer lenientEmptyBeans() {
        return b -> b.featuresToDisable(SerializationFeature.FAIL_ON_EMPTY_BEANS);
    }
}
