package com.commutepool;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;
@SpringBootApplication @EnableScheduling
public class CommutePoolApplication { public static void main(String[] args) { SpringApplication.run(CommutePoolApplication.class,args); } }
