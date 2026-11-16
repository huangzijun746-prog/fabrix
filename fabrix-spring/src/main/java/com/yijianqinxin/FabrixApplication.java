package com.yijianqinxin;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/**
 * 衣见倾心智能穿搭平台 API —— Spring Boot 版。
 *
 * 由 fabrix-hono（Node/Hono）迁移而来，接口契约保持一致：
 * 前端无需任何改动，仅切换 API_BASE 指向即可。
 */
@SpringBootApplication
@ConfigurationPropertiesScan
public class FabrixApplication {

    public static void main(String[] args) {
        SpringApplication.run(FabrixApplication.class, args);
    }
}
